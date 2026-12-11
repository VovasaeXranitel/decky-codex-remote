import unittest
from unittest.mock import Mock, patch

from scripts.check_app_server import stop_server


class SmokeCleanupTest(unittest.TestCase):
    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_windows_stops_process_tree_before_waiting(self, run):
        process = Mock(pid=1234)
        process.poll.return_value = None
        run.return_value.returncode = 0
        stop_server(process)
        self.assertEqual(run.call_args.args[0], ["taskkill", "/PID", "1234", "/T", "/F"])
        process.terminate.assert_not_called()
        process.wait.assert_called_once_with(timeout=10)

    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_cleanup_failure_is_not_hidden(self, run):
        process = Mock(pid=1234)
        process.poll.return_value = None
        run.return_value.returncode = 1
        with self.assertRaises(RuntimeError):
            stop_server(process)

    @patch("scripts.check_app_server.os.name", "posix")
    def test_other_platforms_terminate_and_wait(self):
        process = Mock()
        process.poll.return_value = None
        stop_server(process)
        process.terminate.assert_called_once_with()
        process.wait.assert_called_once_with(timeout=10)

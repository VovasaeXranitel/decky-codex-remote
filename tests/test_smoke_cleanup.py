import subprocess
import unittest
from unittest.mock import Mock, patch

from scripts.check_app_server import stop_server


class SmokeCleanupTest(unittest.TestCase):
    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_eof_shutdown_is_preferred_over_forced_termination(self, run):
        process = Mock(pid=1234)
        process.wait.return_value = 0
        stop_server(process)
        process.stdin.close.assert_called_once()
        process.wait.assert_called_once_with(timeout=5)
        run.assert_not_called()
        process.terminate.assert_not_called()

    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_windows_stops_process_tree_if_eof_shutdown_times_out(self, run):
        process = Mock(pid=1234)
        process.poll.return_value = None
        process.wait.side_effect = [subprocess.TimeoutExpired("fixture", 5), -1]
        run.return_value.returncode = 0
        stop_server(process)
        self.assertEqual(run.call_args.args[0], ["taskkill", "/PID", "1234", "/T", "/F"])
        process.terminate.assert_not_called()
        self.assertEqual([c.kwargs["timeout"] for c in process.wait.call_args_list], [5, 10])

    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_cleanup_failure_is_not_hidden(self, run):
        process = Mock(pid=1234)
        process.poll.return_value = None
        process.wait.side_effect = subprocess.TimeoutExpired("fixture", 5)
        run.return_value.returncode = 1
        with self.assertRaises(RuntimeError):
            stop_server(process)

    @patch("scripts.check_app_server.subprocess.run")
    @patch("scripts.check_app_server.os.name", "nt")
    def test_nonzero_taskkill_requires_a_confirmed_exit(self, run):
        process = Mock(pid=1234)
        process.poll.return_value = None
        process.wait.side_effect = [subprocess.TimeoutExpired("fixture", 5), 0]
        run.return_value.returncode = 1
        stop_server(process)
        self.assertEqual(process.wait.call_count, 2)

    @patch("scripts.check_app_server.os.name", "posix")
    def test_other_platforms_terminate_after_eof_timeout(self):
        process = Mock()
        process.poll.return_value = None
        process.wait.side_effect = [subprocess.TimeoutExpired("fixture", 5), -1]
        stop_server(process)
        process.terminate.assert_called_once_with()
        self.assertEqual([c.kwargs["timeout"] for c in process.wait.call_args_list], [5, 10])

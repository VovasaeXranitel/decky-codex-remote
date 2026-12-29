import unittest
from unittest.mock import Mock, patch
from py_modules.codex_remote.application.turn_options import summary, catalog, turn_options
from py_modules.codex_remote.application.codex_session import CodexSession
from py_modules.codex_remote.application.transcript_mapper import TranscriptMapper
from py_modules.codex_remote.infrastructure.voice import Voice, archive


class FeatureTest(unittest.TestCase):
    def test_file_details_filter_before_truncation(self):
        mapper = TranscriptMapper()
        item = {"type":"fileChange", "changes":[
            {"path":"a/demo", "kind":"update", "diff":"x" * 70000},
            {"path":"b/demo", "kind":"update", "diff":"-old\n+new"}]}
        self.assertEqual(mapper.detail(item, "b/demo"), "update: b/demo\n-old\n+new")
        self.assertTrue(mapper.detail(item).startswith("update: a/demo"))
        self.assertEqual(mapper.detail(item, "demo"), "No details available.")

    def test_details_are_scoped_to_session_thread_and_turn(self):
        client = CodexSession()
        client._active_thread_id = "thread"
        client._last_state.update(threadId="thread", result=summary({"id":"turn","items":[]}))
        session = client.session_id
        self.assertEqual(client.task_result(session,"thread","turn")["id"], "turn")
        for args in (("old","thread","turn"), (session,"other","turn"), (session,"thread","old")):
            with self.assertRaises(ValueError):
                client.task_result(*args)

    def test_turn_scope(self):
        models = catalog({"data":[{"model":"a","supportedReasoningEfforts":[{"reasoningEffort":"high"}]},
                                   {"model":"b","hidden":True}]})
        self.assertEqual(len(models), 1)
        for option in ({"model":"b"}, {"model":"a","effort":"fake"}, {"model":"a","approvalPolicy":"never"}):
            with self.assertRaises(ValueError):
                turn_options(option, models)
        plan = turn_options({"model":"a","effort":"high","mode":"plan"},models)
        self.assertEqual(plan["collaborationMode"]["settings"]["reasoning_effort"],"high")
        self.assertEqual(turn_options({}, models), {})

    def test_results(self):
        turn = {"items":[{"type":"commandExecution","id":"c","exitCode":1},
                         {"type":"fileChange","id":"p","changes":[
                             {"path":"a","diff":"--- a\n+++ b\n@@\n-old\n+new\n+more"},
                             {"path":"b","diff":""}]}]}
        result = summary(turn)
        self.assertEqual(result["commands"][0]["exit"],1)
        self.assertEqual(result["files"][0],dict(path="a",added=2,removed=1,ids=["p"],known=True))
        self.assertFalse(result["files"][1]["known"])

    def test_background_rate(self):
        client = CodexSession()
        self.assertEqual(client.refresh_interval(),20)
        client.foreground(True)
        self.assertEqual(client.refresh_interval(),2.5)
        client._foreground_until = 0
        self.assertEqual(client.refresh_interval(),60)

    def test_mic_cancel_requires_recording_token(self):
        voice = Voice(None)
        voice.process = Mock()
        voice.process.poll.return_value = None
        voice.token = "id"
        voice.run("cancel","ru","stale")
        voice.process.terminate.assert_not_called()
        voice.run("cancel","ru","id")
        voice.process.terminate.assert_called_once()

    def test_bad_speech_archive(self):
        with patch("urllib.request.urlopen") as mock:
            mock.return_value.__enter__.return_value.read.return_value = b"invalid"
            with self.assertRaises(ValueError):
                archive("invalid","bad")

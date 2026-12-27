import unittest

from py_modules.codex_remote.application.app_server_protocol import RpcError
from py_modules.codex_remote.application.thread_history import ThreadHistory


def turn(turn_id, text):
    return {"id": turn_id, "items": [{"id": turn_id + "-item", "type": "agentMessage", "text": text}], "status": "completed"}


class ThreadHistoryTest(unittest.TestCase):
    def test_pages_are_chronological_and_refresh_preserves_loaded_older_turns(self):
        calls = []
        def rpc(method, params, timeout=6):
            calls.append((method, params))
            if method == "thread/read":
                self.assertFalse(params["includeTurns"])
                return {"thread": {"id": "chat"}}
            if params.get("cursor"):
                return {"data": [turn("1", "old")], "nextCursor": None}
            return {"data": [turn("3", "new"), turn("2", "middle")], "nextCursor": "older"}
        history = ThreadHistory(rpc)
        self.assertEqual([t["id"] for t in history.read("chat")["turns"]], ["2", "3"])
        self.assertEqual(history.cursor("chat"), "older")
        history.load_older("chat", "older")
        self.assertEqual([t["id"] for t in history.read("chat")["turns"]], ["1", "2", "3"])
        self.assertIsNone(history.cursor("chat"))

    def test_only_unknown_method_allows_legacy_full_history_fallback(self):
        def rpc(method, params, timeout=6):
            if method == "thread/turns/list":
                raise RpcError({"code": -32601, "message": "Method not found"})
            return {"thread": {"id": "old", "turns": [turn("1", "legacy")] if params["includeTurns"] else []}}
        self.assertEqual(ThreadHistory(rpc).read("old")["turns"][0]["id"], "1")

    def test_timeout_does_not_fall_back_to_expensive_full_read(self):
        def rpc(method, params, timeout=6):
            if method == "thread/turns/list":
                raise TimeoutError("offline")
            return {"thread": {"id": "chat"}}
        with self.assertRaises(TimeoutError):
            ThreadHistory(rpc).read("chat")

    def test_repeated_cursor_is_rejected(self):
        history = ThreadHistory(lambda *args, **kwargs: {"data": [], "nextCursor": "older"})
        with self.assertRaises(ValueError):
            history.load_older("chat", "stale")


if __name__ == "__main__":
    unittest.main()

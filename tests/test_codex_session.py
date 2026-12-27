import unittest
import threading
import time
from typing import Any
from unittest.mock import patch
from unittest.mock import Mock

from py_modules.codex_remote.application.codex_session import CodexSession
from py_modules.codex_remote.application.app_server_protocol import RpcError
from py_modules.codex_remote.domain.models import AuthorizationRequired, HostStreamLost


class StoredThreadSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.resumed = False

    def _rpc(self, method: str, params: dict[str, Any] | None = None, timeout: float = 6) -> Any:
        if method == "thread/turns/list":
            raise RpcError({"code": -32601, "message": "Method not found"})
        if method == "thread/loaded/list":
            return {"data": []}
        if method == "thread/list":
            return {
                "data": [
                    {
                        "id": "thread-1",
                        "name": "Persisted chat",
                        "status": {"type": "notLoaded"},
                        "turns": [],
                    }
                ]
            }
        if method == "thread/resume":
            self.resumed = True
            return {"thread": {"id": "thread-1", "name": "Persisted chat"}}
        if method == "thread/read":
            if not self.resumed:
                raise RuntimeError("thread not found")
            return {
                "thread": {
                    "id": "thread-1",
                    "name": "Persisted chat",
                    "status": {"type": "idle"},
                    "turns": [],
                }
            }
        raise AssertionError(f"Unexpected RPC method: {method}")


class OfflineSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.started = threading.Event()
        self.release = threading.Event()

    def _run(self) -> None:
        self.started.set()
        self.release.wait(6)


class FailedConnectionSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.reply_sent = False

    def connect(self) -> dict[str, Any]:
        return {"ok": False, "message": "Connection failed: offline"}

    def _send_reply(self, text: str) -> None:
        self.reply_sent = True


class InitializingSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.events: list[str] = []

    def _connect_socket(self) -> None:
        self.events.append("connect")

    def _rpc(self, method: str, params: dict[str, Any] | None = None, timeout: float = 6) -> Any:
        self.events.append(method)
        return {}

    def _send_json(self, message: dict[str, Any]) -> None:
        self.events.append(str(message.get("method") or "message"))

    def _refresh_snapshot(self, force: bool = False) -> None:
        self.events.append("refresh")

    def _receive_once(self, timeout: float = 1.0) -> None:
        self.events.append("receive")
        self._stop.set()


class BusyThreadSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.resume_attempts: list[str] = []

    def _rpc(self, method: str, params: dict[str, Any] | None = None, timeout: float = 6) -> Any:
        if method == "thread/turns/list":
            raise RpcError({"code": -32601, "message": "Method not found"})
        params = params or {}
        if method == "thread/loaded/list":
            return {"data": []}
        if method == "thread/list":
            return {
                "data": [
                    {"id": "thread-busy", "name": "Desktop chat", "status": {"type": "notLoaded"}, "turns": []},
                    {"id": "thread-free", "name": "Deck chat", "status": {"type": "notLoaded"}, "turns": []},
                ]
            }
        if method == "thread/resume":
            thread_id = str(params.get("threadId"))
            self.resume_attempts.append(thread_id)
            if thread_id == "thread-busy":
                raise RuntimeError("thread already has an active writer")
            return {"thread": {"id": thread_id}}
        if method == "thread/read":
            return {
                "thread": {
                    "id": params.get("threadId"),
                    "name": "Deck chat",
                    "status": {"type": "idle"},
                    "turns": [],
                }
            }
        raise AssertionError(f"Unexpected RPC method: {method}")


class ReadableBusyThreadSession(CodexSession):
    def __init__(self) -> None:
        super().__init__()
        self.resume_attempts: list[str] = []

    def connect(self) -> dict[str, Any]:
        self._connected = True
        return {"ok": True, "message": "Connected."}

    def _rpc(self, method: str, params: dict[str, Any] | None = None, timeout: float = 6) -> Any:
        if method == "thread/turns/list":
            raise RpcError({"code": -32601, "message": "Method not found"})
        params = params or {}
        if method == "thread/loaded/list":
            return {"data": ["thread-installer"]}
        if method == "thread/list":
            return {
                "data": [
                    {"id": "thread-target", "name": "Target chat", "status": {"type": "notLoaded"}, "turns": []},
                    {"id": "thread-installer", "name": "Installer", "status": {"type": "idle"}, "turns": []},
                ]
            }
        if method == "thread/resume":
            thread_id = str(params.get("threadId"))
            self.resume_attempts.append(thread_id)
            if thread_id == "thread-target":
                raise RuntimeError("thread already has an active writer")
            return {"thread": {"id": thread_id}}
        if method == "thread/read":
            thread_id = str(params.get("threadId"))
            return {
                "thread": {
                    "id": thread_id,
                    "name": "Target chat" if thread_id == "thread-target" else "Installer",
                    "status": {"type": "active" if thread_id == "thread-target" else "idle"},
                    "turns": [],
                }
            }
        raise AssertionError(f"Unexpected RPC method: {method}")


class CodexSessionTest(unittest.TestCase):
    def test_start_chat_limits_workspace_and_dispatches_once(self):
        session = CodexSession()
        session._connected = True
        session._threads = [{"cwd": "/project"}]
        sid = session.session_id
        with patch.object(session, "_rpc", side_effect=[{"thread": {"id": "new", "cwd": "/project"}}, {}]) as rpc:
            for args in [("stale", "/project", "go"), (sid, "/other", "go"), (sid, "/project", " ")]:
                with self.assertRaises(ValueError):
                    session.start_chat(*args)
            rpc.assert_not_called()
            self.assertEqual(session.start_chat(sid, "/project", "go"), "new")
            self.assertEqual([call.args[0] for call in rpc.call_args_list], ["thread/start", "turn/start"])
            self.assertEqual(rpc.call_args.args[1]["threadId"], "new")
            self.assertNotIn("collaborationMode", rpc.call_args.args[1])

    def test_plan_prefix_sets_only_this_new_chat_to_plan_mode(self):
        session = CodexSession()
        session._connected = True
        session._threads = [{"cwd": "/project"}]
        start = {"thread": {"id": "new", "cwd": "/project"}, "model": "chosen", "reasoningEffort": "medium"}
        with patch.object(session, "_rpc", side_effect=[start, {}]) as rpc:
            with self.assertRaises(ValueError):
                session.start_chat(session.session_id, "/project", "/plan  ")
            rpc.assert_not_called()
            session.start_chat(session.session_id, "/project", "/plan Ask me first")
            self.assertEqual(rpc.call_args.args[1], {
                "threadId": "new", "input": [{"type": "text", "text": "Ask me first"}],
                "collaborationMode": {"mode": "plan", "settings": {
                    "model": "chosen", "reasoning_effort": "medium", "developer_instructions": None}},
            })

    def test_start_chat_does_not_send_after_disconnect(self):
        session = CodexSession()
        session._connected = True
        session._threads = [{"cwd": "/project"}]
        original_rpc = session._rpc
        def rpc(method, params, timeout):
            if method == "thread/start":
                session.disconnect()
                return {"thread": {"id": "new", "cwd": "/project"}}
            return original_rpc(method, params, timeout)
        with patch.object(session, "_rpc", side_effect=rpc), self.assertRaisesRegex(RuntimeError, "changed"):
            session.start_chat(session.session_id, "/project", "go")

    def test_details_are_scoped_to_connected_session_and_selected_history(self):
        session = CodexSession()
        session._connected = True
        session._active_thread_id = "test"
        session._last_state["threadId"] = "test"
        session._history._turns["test"] = [{"items": [
            {"id": "cmd", "type": "commandExecution", "command": "test", "exitCode": 0,
             "aggregatedOutput": "x" * 2000},
            {"id": "file", "type": "fileChange", "changes": [
                {"path": "demo", "kind": {"type": "update"}, "diff": "-old\n+new"}]},
        ]}]
        sid = session.session_id
        self.assertIn("Exit code: 0\n\n" + "x" * 2000, session.item_detail(sid, "test", "cmd"))
        self.assertEqual(session.item_detail(sid, "test", "file"), "update: demo\n-old\n+new")
        for args in [(sid, "other", "cmd"), ("old", "test", "cmd"), (sid, "test", "missing")]:
            with self.assertRaises(ValueError):
                session.item_detail(*args)
        session.disconnect()
        with self.assertRaises(ValueError):
            session.item_detail(session.session_id, "test", "cmd")

    def test_connection_reason_is_safe_and_clears_after_recovery(self):
        for error, reason in [(AuthorizationRequired, "auth"), (HostStreamLost, "host"),
                              (ConnectionResetError, "network"), (RuntimeError, "unknown")]:
            with self.subTest(reason=reason):
                session = InitializingSession()
                with patch.object(session, "_start_connection"), patch.object(
                    session, "_connect_socket", side_effect=[error("secret-marker"), None]
                ), patch.object(session._stop, "wait") as wait:
                    snapshots = []
                    wait.side_effect = lambda _: snapshots.append(session.state())
                    session._run()
                    self.assertEqual(snapshots[0]["connection"]["reason"], reason)
                    self.assertNotIn("secret-marker", str(snapshots))
                    self.assertEqual(session.state()["connection"], {"phase": "ready"})

    def test_state_starts_offline_connection_without_waiting(self) -> None:
        session = OfflineSession()
        session.configure({"relayEnvironmentId": "env-offline"})

        started_at = time.perf_counter()
        session.state()
        elapsed = time.perf_counter() - started_at
        session.release.set()

        self.assertTrue(session.started.wait(0.1))
        self.assertLess(elapsed, 0.25)

    def test_refresh_resumes_stored_thread_before_using_it(self) -> None:
        session = StoredThreadSession()
        session._connected = True

        session._refresh_snapshot(force=True)

        self.assertTrue(session.resumed)
        self.assertEqual(session._last_state["threadId"], "thread-1")
        self.assertEqual(session._last_state["thread"], "Persisted chat")
        self.assertTrue(session._last_state["threads"][0]["loaded"])

    def test_send_action_does_not_wait_for_reconnect_or_send_offline(self) -> None:
        session = FailedConnectionSession()

        with patch.object(session, "connect") as connect, self.assertRaisesRegex(RuntimeError, "Nothing was sent"):
            session.send_action("reply", "Continue")
        connect.assert_not_called()

        self.assertFalse(session.reply_sent)

    def test_run_acknowledges_initialize_before_other_requests(self) -> None:
        session = InitializingSession()

        session._run()

        self.assertEqual(session.events[:4], ["connect", "initialize", "initialized", "refresh"])

    def test_refresh_skips_thread_owned_by_another_writer(self) -> None:
        session = BusyThreadSession()
        session._connected = True

        session._refresh_snapshot(force=True)

        self.assertEqual(session.resume_attempts, ["thread-busy", "thread-free"])
        self.assertEqual(session._last_state["threadId"], "thread-free")
        self.assertEqual(session._last_state["thread"], "Deck chat")

    def test_select_thread_keeps_busy_chat_selected_for_reading(self) -> None:
        session = ReadableBusyThreadSession()

        state = session.select_thread("thread-target")

        self.assertEqual(session.resume_attempts, [])
        self.assertEqual(state["threadId"], "thread-target")
        self.assertEqual(state["thread"], "Target chat")

    def test_receive_loop_retries_a_transient_connection_failure(self) -> None:
        class RetryingSession(InitializingSession):
            attempts = 0

            def _connect_socket(self):
                self.attempts += 1
                if self.attempts == 1:
                    raise OSError("temporary disconnect")

        session = RetryingSession()
        with patch.object(session._stop, "wait", return_value=False):
            session._run()
        self.assertEqual(session.attempts, 2)

    def test_worker_refresh_propagates_transport_failure_for_reconnect(self):
        session = CodexSession()
        session._connected = True
        session._thread = threading.current_thread()
        for error in (TimeoutError(), ConnectionError(), HostStreamLost("offline")):
            with patch.object(session, "_rpc", side_effect=error), self.assertRaises(type(error)):
                session._refresh_snapshot(resume_unloaded=False)
            self.assertTrue(session._refresh_finished.is_set())

    def test_reader_failure_does_not_leave_pending_rpc(self):
        session = CodexSession()
        session._thread = threading.current_thread()
        with patch.object(session, "_send_json"), patch.object(session, "_receive_once", side_effect=ConnectionError()):
            with self.assertRaises(ConnectionError):
                session._rpc("thread/list")
        self.assertEqual(session._pending, {})

    def test_worker_loses_connection_on_relay_close_but_not_rpc_rejection(self):
        session = CodexSession()
        session._thread = threading.current_thread()
        session._connected = True
        session._transport = Mock()
        session._transport.receive_frame.side_effect = RuntimeError("Relay closed the connection")
        with self.assertRaises(ConnectionError):
            session._refresh_snapshot(resume_unloaded=False)
        self.assertFalse(session._pending)
        with patch.object(session, "_rpc", side_effect=RpcError({"code": -32602, "message": "Bad request"})):
            session._refresh_snapshot(resume_unloaded=False)
        self.assertTrue(session._connected)

    def test_connection_loss_preserves_reading_context_but_retires_authority(self) -> None:
        class Reconnecting(InitializingSession):
            attempts = 0

            def _connect_socket(self):
                self.attempts += 1
                if self.attempts == 1:
                    raise OSError("network lost")
                self.recovered_from = dict(self._last_state)
                self.recovered_session_id = self.session_id
                self.recovered_requests = dict(self._requests)

        session = Reconnecting()
        old_id = session.session_id
        transcript = [{"id": "message", "body": "Cached reply"}]
        session._active_thread_id = "selected"
        session._last_state.update(threadId="selected", thread="Selected chat", transcript=transcript,
                                   historyCursor="earlier", status="approval", approvalText="Old approval",
                                   command="old command", pendingInput={"id": "old-question"},
                                   threads=[{"id": "selected", "status": "working"}])
        session._requests["old"] = {"kind": "approval", "params": {"threadId": "selected"}}
        with patch.object(session._stop, "wait", return_value=False):
            session._run()
        self.assertEqual(session.recovered_from["transcript"], transcript)
        self.assertEqual(session.recovered_from["threadId"], "selected")
        self.assertEqual(session.recovered_from["historyCursor"], "earlier")
        self.assertEqual(session.recovered_from["status"], "disconnected")
        self.assertEqual(session.recovered_from["threads"][0]["status"], "disconnected")
        self.assertNotEqual(session.recovered_session_id, old_id)
        self.assertEqual(session.recovered_requests, {})
        self.assertNotIn("approvalText", session.recovered_from)
        self.assertNotIn("pendingInput", session.recovered_from)
        self.assertNotIn("command", session.recovered_from)

    def test_offline_state_cannot_publish_stale_actionable_requests(self) -> None:
        session = CodexSession()
        session.disconnect()
        session._last_state.update(threadId="selected", status="working", approvalText="Stale",
                                   threads=[{"id": "selected", "status": "approval"}])
        session._requests["stale"] = {"kind": "approval", "params": {"threadId": "selected"}}
        state = session.state()
        self.assertEqual(state["connection"]["phase"], "offline")
        self.assertEqual(state["status"], "disconnected")
        self.assertEqual(state["threads"][0]["status"], "disconnected")
        self.assertNotIn("approvalText", state)

    def test_action_context_changed_during_preparation_cannot_send_or_leak_pending_rpc(self) -> None:
        session = CodexSession()
        session._connected = True
        session._transport = Mock()
        original_id = session.session_id

        def delayed_reply(text):
            session._session_id = "replacement-context"
            session._rpc("turn/start", {"threadId": "other", "input": text})

        session._send_reply = delayed_reply
        with self.assertRaisesRegex(RuntimeError, "before dispatch"):
            session.send_action("reply", "Original draft", original_id)
        session._transport.send_json.assert_not_called()
        self.assertEqual(session._pending, {})
        self.assertFalse(hasattr(session._action_context, "session_id"))

    def test_chat_selection_retires_previous_ui_action_token(self) -> None:
        session = ReadableBusyThreadSession()
        old_id = session.session_id
        session.select_thread("thread-target")
        self.assertNotEqual(old_id, session.session_id)
        with self.assertRaisesRegex(ValueError, "chat changed"):
            session.send_action("reply", "Draft for old chat", old_id)

    def test_failed_initial_snapshot_cannot_be_treated_as_ready(self) -> None:
        session = CodexSession()
        session._rpc = Mock(side_effect=TimeoutError("history unavailable"))
        with self.assertRaises(TimeoutError):
            session._refresh_snapshot(force=True)
        self.assertFalse(session._connected)

    def test_inflight_refresh_cannot_restore_previous_chat_after_switch(self) -> None:
        class SwitchingSession(ReadableBusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/read":
                    self._selection_generation += 1
                    self._active_thread_id = "new-selection"
                    self._last_state = {"threadId": "new-selection"}
                return super()._rpc(method, params, timeout)

        session = SwitchingSession()
        session._connected = True
        session._active_thread_id = "thread-target"
        session._read_only_selection = True
        session._refresh_snapshot()
        self.assertEqual(session._last_state["threadId"], "new-selection")
        self.assertEqual(session._active_thread_id, "new-selection")

    def test_refresh_discards_a_turn_that_finished_while_disconnected(self) -> None:
        session = ReadableBusyThreadSession()
        session._connected = True
        session._active_thread_id = "thread-target"
        session._active_turn_id = "finished-offline"
        session._read_only_selection = True
        session._refresh_snapshot()
        self.assertIsNone(session._active_turn_id)
        self.assertEqual(session._active_thread_id, "thread-target")

    def test_reconnect_clears_old_turn_without_losing_selected_chat(self) -> None:
        class Reconnecting(InitializingSession):
            attempts = 0

            def _connect_socket(self):
                self.attempts += 1
                if self.attempts == 1:
                    raise OSError("network lost")
                self.assert_reconnected_state = (self._active_thread_id, self._active_turn_id)

        session = Reconnecting()
        session._active_thread_id = "selected"
        session._active_turn_id = "stale-turn"
        with patch.object(session._stop, "wait", return_value=False):
            session._run()
        self.assertEqual(session.assert_reconnected_state, ("selected", None))

    def test_snapshot_does_not_clear_a_newer_turn_notification(self) -> None:
        class TurnDuringRead(ReadableBusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/read":
                    self._handle_notification("turn/started", {"threadId": "thread-target", "turn": {"id": "new-turn"}})
                result = super()._rpc(method, params, timeout)
                if method == "thread/read":
                    result["thread"]["status"] = {"type": "idle"}
                return result

        session = TurnDuringRead()
        session._connected = True
        session._active_thread_id = "thread-target"
        session._read_only_selection = True
        session._refresh_snapshot()
        self.assertEqual(session._active_turn_id, "new-turn")
        self.assertEqual(session._last_state["status"], "working")
        self.assertEqual(next(t for t in session._last_state["threads"] if t["active"])["status"], "working")

    def test_disconnect_invalidates_a_refresh_already_reading_history(self) -> None:
        class DisconnectDuringRead(ReadableBusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/read":
                    self.disconnect()
                return super()._rpc(method, params, timeout)

        session = DisconnectDuringRead()
        session._connected = True
        session._active_thread_id = "thread-target"
        session._read_only_selection = True
        session._refresh_snapshot()
        self.assertEqual(session.state()["status"], "disconnected")

    def test_select_waits_for_previous_refresh_and_returns_matching_chat(self) -> None:
        started = threading.Event()
        release = threading.Event()

        class ConcurrentSession(ReadableBusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/read" and params["threadId"] == "thread-installer":
                    started.set()
                    if not release.wait(2):
                        raise TimeoutError("test release timed out")
                return super()._rpc(method, params, timeout)

        session = ConcurrentSession()
        session._connected = True
        session._active_thread_id = "thread-installer"
        session._last_state.update(threadId="thread-installer", status="idle")
        reader = threading.Thread(target=session._refresh_snapshot)
        reader.start()
        self.assertTrue(started.wait(1))
        timer = threading.Timer(.02, release.set)
        timer.start()
        try:
            result = session.select_thread("thread-target")
            self.assertEqual(result["threadId"], "thread-target")
            self.assertEqual(session._active_thread_id, "thread-target")
        finally:
            release.set()
            reader.join(2)
            timer.join(1)
        self.assertFalse(reader.is_alive())

    def test_failed_select_does_not_leave_another_chat_as_write_target(self) -> None:
        class FailedRead(ReadableBusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/read" and params["threadId"] == "thread-target":
                    raise TimeoutError("offline")
                return super()._rpc(method, params, timeout)

        session = FailedRead()
        session._last_state.update(threadId="previous", status="idle")
        session._active_thread_id = "previous"
        with self.assertRaises(RuntimeError):
            session.select_thread("thread-target")
        self.assertEqual(session._active_thread_id, "previous")
        self.assertEqual(session._last_state["threadId"], "previous")

    def test_select_retries_when_another_reader_wins_the_wakeup(self) -> None:
        class LostWakeup(ReadableBusyThreadSession):
            attempts = 0

            def _refresh_snapshot(self, *args, **kwargs):
                self.attempts += 1
                if self.attempts < 3:
                    return False
                return super()._refresh_snapshot(*args, **kwargs)

        session = LostWakeup()
        self.assertEqual(session.select_thread("thread-target")["threadId"], "thread-target")
        self.assertEqual(session.attempts, 3)

    def test_failed_selection_rechecks_previous_turn_before_replying(self) -> None:
        class PreviousRunning(ReadableBusyThreadSession):
            calls = []

            def _rpc(self, method, params=None, timeout=6):
                if method == "turn/steer":
                    self.calls.append((method, params))
                    return {}
                if method == "thread/read" and params["threadId"] == "thread-target":
                    raise TimeoutError("offline target")
                result = super()._rpc(method, params, timeout)
                if method == "thread/read":
                    result["thread"]["turns"] = [{"id": "previous-running", "status": "inProgress", "items": []}]
                return result

        session = PreviousRunning()
        session._last_state.update(threadId="previous", status="working")
        session._active_thread_id = "previous"
        with self.assertRaises(RuntimeError):
            session.select_thread("thread-target")
        session._send_reply("Continue the agreed test")
        method, params = session.calls[-1]
        self.assertEqual(method, "turn/steer")
        self.assertEqual((params["threadId"], params["expectedTurnId"]), ("previous", "previous-running"))

    def test_empty_list_cannot_overwrite_disconnect(self) -> None:
        class EmptyAfterDisconnect(CodexSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/list":
                    self.disconnect()
                return {"data": []}

        session = EmptyAfterDisconnect()
        session._connected = True
        session._refresh_snapshot()
        self.assertEqual(session.state()["status"], "disconnected")

    def test_busy_list_cannot_overwrite_disconnect(self) -> None:
        class BusyAfterDisconnect(BusyThreadSession):
            def _rpc(self, method, params=None, timeout=6):
                if method == "thread/resume":
                    self.disconnect()
                    raise RuntimeError("active writer")
                return super()._rpc(method, params, timeout)

        session = BusyAfterDisconnect()
        session._connected = True
        session._refresh_snapshot()
        self.assertEqual(session.state()["status"], "disconnected")

    def test_reply_does_not_follow_selection_changed_during_resume(self) -> None:
        session = CodexSession()
        session._active_thread_id = "original"
        session._read_only_selection = True
        calls = []
        def rpc(method, params, timeout=6):
            calls.append(method)
            if method == "thread/resume":
                session._active_thread_id = "other"
            return {}
        session._rpc = rpc
        with self.assertRaises(RuntimeError):
            session._send_reply("original draft")
        self.assertEqual(calls, ["thread/resume"])

    def test_interrupt_does_not_clear_new_selection_turn(self) -> None:
        session = CodexSession()
        session._active_thread_id, session._active_turn_id = "original", "turn-a"
        def rpc(method, params, timeout=6):
            self.assertEqual(params, {"threadId": "original", "turnId": "turn-a"})
            session._active_thread_id, session._active_turn_id = "other", "turn-b"
            return {}
        session._rpc = rpc
        session._interrupt()
        self.assertEqual((session._active_thread_id, session._active_turn_id), ("other", "turn-b"))

    def test_turn_start_response_cannot_restore_an_already_completed_turn(self) -> None:
        session = CodexSession()
        session._active_thread_id = "selected"
        def rpc(method, params, timeout=6):
            self.assertEqual(method, "turn/start")
            session._handle_notification("turn/completed", {"threadId": "selected", "turn": {"id": "fast-turn"}})
            return {"turn": {"id": "fast-turn", "status": "inProgress"}}
        session._rpc = rpc
        session._send_reply("Safe test")
        self.assertIsNone(session._active_turn_id)

    def test_sent_reply_has_only_the_authoritative_user_item(self) -> None:
        session = CodexSession()
        session._active_thread_id = "selected"
        session._last_state["transcript"] = []
        session._rpc = Mock(return_value={"turn": {"id": "turn"}})
        session._send_reply("P0 text")
        session._handle_notification("item/completed", {
            "threadId": "selected", "item": {"id": "server-user-id", "type": "userMessage",
                "content": [{"type": "text", "text": "P0 text"}]}})
        users = [item for item in session._last_state["transcript"] if item["kind"] == "user"]
        self.assertEqual([(item["id"], item["body"]) for item in users], [("server-user-id", "P0 text")])


if __name__ == "__main__":
    unittest.main()

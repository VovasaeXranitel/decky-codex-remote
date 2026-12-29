import json
import unittest
from unittest.mock import patch

from py_modules.codex_remote.application.codex_session import CodexSession


class RecordingSession(CodexSession):
    def __init__(self):
        super().__init__()
        self.sent = []
        self._connected = True
        self._active_thread_id = "selected"

    def _send_json(self, message):
        self.sent.append(message)

    def connect(self):
        return {"ok": True}

    def _refresh_snapshot(self, *args, **kwargs):
        pass


class ProtocolCompatibilityTest(unittest.TestCase):
    def test_async_form_is_structured_and_answered_once_as_user_input(self):
        session = RecordingSession()
        item = {"type": "agentMessage", "id": "call_1", "delivery": "async",
                "questions": [{"title": "Choose", "options": ["Panel", "Full"]}]}
        turn = {"status": "inProgress", "items": [item]}
        form = session._latest_form({"turns": [turn]})
        session._last_state.update(threadId="selected", asyncForm=form, threads=[{"id": "selected", "status": "working"}])
        self.assertEqual(session.state()["threads"][0]["status"], "approval")
        self.assertEqual(session.state()["pendingInput"]["questions"][0]["options"][1], {"label": "Full"})
        self.assertNotIn("asyncForm", session.state())
        payload = {"requestId": "call_1", "answers": {"0": {"answers": ["Full"]}}}
        with patch.object(session, "_send_reply") as send:
            for bad in [{**payload, "requestId": "old"}, {**payload, "answers": {"0": {"answers": ["Other"]}}}]:
                with self.assertRaises(ValueError):
                    session.send_action("answerForm", json.dumps(bad))
            session.send_action("answerForm", json.dumps(payload))
            with self.assertRaises(ValueError):
                session.send_action("answerForm", json.dumps(payload))
            send.assert_called_once_with("Full")
        self.assertNotIn("pendingInput", session.state())
        self.assertEqual(session.state()["threads"][0]["status"], "working")
        self.assertEqual(session.sent, [])

    def test_async_form_never_guesses_from_text_or_reopens_after_a_reply(self):
        item = {"type": "agentMessage", "id": "q", "delivery": "async",
                "text": "Question?", "questions": [{"title": "Question?"}]}
        for later in ({"type": "userMessage"}, {"type": "agentMessage"}, {"type": "plan"}, {"isSteer": True}):
            self.assertIsNone(CodexSession._latest_form({"turns": [{"status": "completed", "items": [item, later]}]}))
        for change in ({"delivery": None}, {"questions": []}, {"questions": [None]}):
            self.assertIsNone(CodexSession._latest_form({"turns": [{"status": "inProgress", "items": [{**item, **change}]}]}))

    def test_waiting_flags_are_attention_not_working(self):
        session = RecordingSession()
        for flag in ("waitingOnApproval", "waitingOnUserInput"):
            self.assertEqual(session._status_from_thread({"status": {"type": "active", "activeFlags": [flag]}}), "approval")
        self.assertEqual(session._status_from_thread({"status": {"type": "active", "activeFlags": []}}), "working")

    def test_background_request_updates_chat_status_without_switching(self):
        session = RecordingSession()
        session._last_state.update(status="idle", threadId="selected", threads=[{"id": "other", "title": "Other", "status": "idle"}])
        session._handle_message({"id": "q2", "method": "item/tool/requestUserInput", "params": {"threadId": "other", "questions": []}})
        state = session.state()
        self.assertEqual(state["threads"][0]["status"], "approval")
        self.assertEqual(session._active_thread_id, "selected")
        self.assertNotIn("pendingInput", state)

    def test_selected_question_is_an_attention_state(self):
        session = RecordingSession()
        session._last_state.update(status="working", threadId="selected")
        session._handle_message({"id": "q3", "method": "item/tool/requestUserInput", "params": {"threadId": "selected", "questions": []}})
        self.assertEqual(session.state()["status"], "approval")

    def test_background_completion_removes_only_matching_blocking_requests(self):
        session = RecordingSession()
        session._last_state.update(status="idle", threadId="selected", threads=[{"id": "other", "title": "Other", "status": "idle"}])
        for request_id, blocking, turn_id in (("blocking", True, "t"), ("nonblocking", False, "t"), ("different", True, "later")):
            session._handle_message({"id": request_id, "method": "item/tool/requestUserInput", "params": {"threadId": "other", "turnId": turn_id, "isBlocking": blocking, "questions": []}})
        session._handle_notification("turn/completed", {"threadId": "other", "turn": {"id": "t"}})
        self.assertNotIn("blocking", session._requests)
        self.assertIn("nonblocking", session._requests)
        self.assertIn("different", session._requests)
        self.assertEqual(session._active_thread_id, "selected")

    def test_turn_start_is_working_before_next_poll(self):
        session = RecordingSession()
        session._last_state.update(status="idle", threadId="selected")
        session._handle_notification("turn/started", {"threadId": "selected", "turn": {"id": "new"}})
        self.assertEqual(session.state()["status"], "working")

    def test_current_stream_events_render_and_ignore_other_threads(self):
        for method in ("item/agentMessage/delta", "item/reasoning/summaryTextDelta", "item/reasoning/textDelta"):
            with self.subTest(method=method):
                session = RecordingSession()
                params = {"threadId": "selected", "itemId": "item", "delta": "hello"}
                session._handle_notification(method, params)
                session._handle_notification(method, {**params, "threadId": "other", "delta": "private"})
                self.assertEqual(session._last_state["transcript"][-1]["body"], "hello")

    def test_loaded_history_survives_turn_events_and_streaming(self):
        for method in ("item/agentMessage/delta", "agent/message/delta"):
            with self.subTest(method=method):
                session = RecordingSession()
                history = [{"id": str(i), "type": "agentMessage", "text": str(i)} for i in range(150)]
                original = session._transcript_from_thread({"turns": [{"items": history}]})
                session._last_state["transcript"] = list(original)
                params = {"threadId": "selected", "turn": {"id": "next"}}
                session._handle_notification("turn/started", params)
                self.assertEqual(session.state()["transcript"][:150], original)
                for delta in ("hel", "lo"):
                    session._handle_notification(method, {"threadId": "selected", "itemId": "reply", "delta": delta})
                streamed = session.state()["transcript"]
                self.assertEqual(streamed[:150], original)
                self.assertEqual([i["body"] for i in streamed[150:] if i["kind"] == "assistant"], ["hello"])
                session._handle_notification("turn/completed", params)
                self.assertEqual(session.state()["transcript"][:150], original)

    def test_stream_delta_replaces_same_item_instead_of_duplicating_it(self):
        session = RecordingSession()
        for delta in ("hel", "lo"):
            session._handle_notification("item/agentMessage/delta", {"threadId": "selected", "itemId": "a", "delta": delta})
        matching = [i for i in session._last_state["transcript"] if i["id"] == "a"]
        self.assertEqual([i["body"] for i in matching], ["hello"])

    def test_completed_item_overrides_stream_with_authoritative_text(self):
        session = RecordingSession()
        session._handle_notification("item/agentMessage/delta", {"threadId": "selected", "itemId": "a", "delta": "draft"})
        session._handle_notification("item/completed", {"threadId": "selected", "item": {"id": "a", "type": "agentMessage", "text": "final"}})
        self.assertEqual([i["body"] for i in session._last_state["transcript"] if i["id"] == "a"], ["final"])

    def test_permission_response_grants_only_requested_permissions(self):
        session = RecordingSession()
        permissions = {"network": {"enabled": True}}
        session._handle_message({"id": 17, "method": "item/permissions/requestApproval", "params": {"threadId": "selected", "permissions": permissions}})
        session.send_action("approve", "17")
        self.assertEqual(session.sent[-1]["result"], {"permissions": permissions, "scope": "turn"})

    def test_permission_denial_grants_nothing(self):
        session = RecordingSession()
        session._handle_message({"id": 18, "method": "item/permissions/requestApproval", "params": {"threadId": "selected", "permissions": {"network": {"enabled": True}}}})
        session.send_action("deny", "18")
        self.assertEqual(session.sent[-1]["result"], {"permissions": {}, "scope": "turn"})

    def test_user_input_roundtrip_and_request_identity(self):
        session = RecordingSession()
        session._handle_message({"id": "input-1", "method": "item/tool/requestUserInput", "params": {"threadId": "selected", "questions": [{"id": "mode", "question": "Mode?", "header": "Mode"}]}})
        self.assertEqual(session.sent, [])
        self.assertEqual(session.state()["pendingInput"]["id"], "input-1")
        session.send_action("answer", json.dumps({"requestId": "input-1", "answers": {"mode": {"answers": ["Fast"]}}}))
        self.assertEqual(session.sent[-1], {"jsonrpc": "2.0", "id": "input-1", "result": {"answers": {"mode": {"answers": ["Fast"]}}}})
        self.assertNotIn("pendingInput", session.state())

    def test_stale_approval_does_not_answer_another_request(self):
        session = RecordingSession()
        session._handle_message({"id": 21, "method": "item/commandExecution/requestApproval", "params": {"threadId": "selected", "command": "echo ok"}})
        for action in ("approve", "deny"):
            for request_id in ("20", None, ""):
                with self.subTest(action=action, request_id=request_id), self.assertRaises(ValueError):
                    session.send_action(action, request_id)
        self.assertEqual(session.sent, [])
        session.send_action("deny", "21")
        with self.assertRaises(ValueError):
            session.send_action("approve", "21")
        self.assertEqual(len(session.sent), 1)

    def test_other_thread_notifications_do_not_change_selection(self):
        session = RecordingSession()
        session._handle_notification("turn/started", {"threadId": "other", "turn": {"id": "foreign"}})
        self.assertEqual(session._active_thread_id, "selected")
        self.assertIsNone(session._active_turn_id)

    def test_request_resolved_elsewhere_is_removed_even_for_background_chat(self):
        session = RecordingSession()
        session._handle_message({"id": 22, "method": "item/commandExecution/requestApproval", "params": {"threadId": "other"}})
        session._handle_notification("serverRequest/resolved", {"threadId": "other", "requestId": 22})
        session._active_thread_id = "other"
        self.assertNotIn("approvalRequest", session.state())

    def test_two_approvals_remain_queued_and_are_answered_by_id(self):
        session = RecordingSession()
        for request_id in (30, 31):
            session._handle_message({"id": request_id, "method": "item/commandExecution/requestApproval", "params": {"threadId": "selected"}})
        session.send_action("deny", "31")
        self.assertEqual(session.sent[-1]["id"], 31)
        self.assertEqual(session.state()["approvalRequest"]["id"], "30")

    def test_incomplete_input_keeps_question_pending_without_sending(self):
        session = RecordingSession()
        session._handle_message({"id": "question", "method": "item/tool/requestUserInput", "params": {"threadId": "selected", "questions": [{"id": "a"}]}})
        with self.assertRaises(ValueError):
            session.send_action("answer", json.dumps({"requestId": "question", "answers": {}}))
        self.assertEqual(session.sent, [])
        self.assertIn("pendingInput", session.state())

    def test_disconnect_is_not_undone_by_configure_and_polling(self):
        session = CodexSession()
        session.configure({"relayEnvironmentId": "env-test"})
        session.disconnect()
        session.configure({"relayEnvironmentId": "env-test"})
        self.assertEqual(session.state()["status"], "disconnected")
        self.assertIsNone(session._thread)

    def test_command_output_keeps_the_command_visible(self):
        session = RecordingSession()
        session._handle_notification("item/started", {"threadId": "selected", "item": {"id": "cmd", "type": "commandExecution", "command": "pnpm test", "status": "inProgress"}})
        session._handle_notification("item/commandExecution/outputDelta", {"threadId": "selected", "itemId": "cmd", "delta": "PASS"})
        self.assertEqual(session._last_state["transcript"][-1]["body"], "pnpm test\n\nPASS")

    def test_nonblocking_question_survives_turn_completion_until_resolved(self):
        session = RecordingSession()
        session._handle_message({"id": "later", "method": "item/tool/requestUserInput", "params": {"threadId": "selected", "turnId": "turn", "isBlocking": False, "questions": [{"id": "a"}]}})
        session._handle_notification("turn/completed", {"threadId": "selected", "turn": {"id": "turn"}})
        self.assertIn("pendingInput", session.state())
        session._handle_notification("serverRequest/resolved", {"threadId": "selected", "requestId": "later"})
        self.assertNotIn("pendingInput", session.state())


if __name__ == "__main__":
    unittest.main()

import json
import socket
import threading
import time
import uuid
from typing import Any

from py_modules.codex_remote import __version__
from py_modules.codex_remote.domain.models import AuthorizationRequired, HostStreamLost, computer_selected, normalize_settings
from py_modules.codex_remote.application.transcript_mapper import TranscriptMapper
from py_modules.codex_remote.application.app_server_protocol import RpcError, approval_result
from py_modules.codex_remote.application.thread_history import ThreadHistory
from py_modules.codex_remote.application.turn_options import catalog, summary, turn_options
from py_modules.codex_remote.infrastructure.relay_transport import RelayTransport


class CodexSession:
    def __init__(self) -> None:
        self._session_id = uuid.uuid4().hex
        self._relay_auth = None
        self._lock = threading.RLock()
        self._action_context = threading.local()
        self._starting_chat = False
        self._models = []
        self._foreground_until = 0.0
        self._eco = False
        self._start_supported = True
        self._connected = False
        self._failure: str | None = None
        self._error = "Not connected."
        self._settings: dict[str, Any] = {}
        self._mapper = TranscriptMapper()
        self._transport = RelayTransport()
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()
        self._next_id = 1
        self._pending: dict[int, dict[str, Any]] = {}
        self._pending_approval: dict[str, Any] | None = None
        self._requests: dict[str, dict[str, Any]] = {}
        self._dismissed_forms: set[tuple[str, str]] = set()
        self._stream_items: dict[str, dict[str, Any]] = {}
        self._read_only_selection = False
        self._history = ThreadHistory(self._rpc)
        self._refreshing = False
        self._refresh_finished = threading.Event()
        self._refresh_finished.set()
        self._selection_generation = 0
        self._turn_generation = 0
        self._connection_enabled = True
        self._active_thread_id: str | None = None
        self._active_turn_id: str | None = None
        self._turn_refresh_required = False
        self._threads: list[dict[str, Any]] = []
        self._messages: list[str] = []
        self._live_items: list[dict[str, Any]] = []
        self._stream_item: dict[str, Any] | None = None
        self._last_state: dict[str, Any] = {
            "status": "disconnected",
            "thread": "Decky remote",
            "threadId": "",
            "threads": [],
            "task": "Connect through ChatGPT Relay",
            "transcript": [
                {
                    "id": "setup",
                    "kind": "system",
                    "title": "Setup",
                    "body": "Sign in to ChatGPT, authorize this Deck and select your paired PC.",
                    "status": "",
                }
            ],
            "messages": ["Sign in to ChatGPT, authorize this Deck and select your paired PC."],
        }

    @property
    def session_id(self) -> str:
        return self._session_id

    def configure(self, settings: dict[str, Any]) -> None:
        normalized = normalize_settings(settings)

        with self._lock:
            if self._settings and normalized["relayEnvironmentId"] == self._settings["relayEnvironmentId"]:
                self._settings = normalized  # autoRefresh is a UI preference, not a transport change.
                return
            self.disconnect()
            self._settings = normalized
            self._error = "Not connected."
            self._connection_enabled = True
            self._history = ThreadHistory(self._rpc)

    def begin_connect(self) -> str | None:
        self._connection_enabled = True
        return self._start_connection()

    def connect(self) -> dict[str, Any]:
        start_error = self.begin_connect()
        if start_error:
            return {"ok": False, "message": start_error}

        deadline = time.time() + 20
        while time.time() < deadline:
            with self._lock:
                if self._connected:
                    return {"ok": True, "message": "Connected."}
                if self._error and self._error not in {"Not connected.", "Initializing Codex App Server connection..."}:
                    return {"ok": False, "message": self._error}
            time.sleep(0.05)

        return {"ok": False, "message": "Connection timed out."}

    def _start_connection(self) -> str | None:
        with self._lock:
            if not self._connection_enabled:
                return "Disconnected."
            if self._thread and self._thread.is_alive():
                return None

            if not computer_selected(self._settings):
                self._error = "Select a paired PC in settings."
                return self._error

            self._stop.clear()
            self._error = "Initializing Codex App Server connection..."
            self._thread = threading.Thread(target=self._run, name="CodexAppClient", daemon=True)
            self._thread.start()
        return None

    def disconnect(self) -> None:
        self._connection_enabled = False
        self._stop.set()
        self._transport.close()
        self._connected = False
        with self._lock:
            self._session_id = uuid.uuid4().hex
            self._failure = None
            self._selection_generation += 1
            self._active_turn_id = None
            self._turn_refresh_required = True
            self._turn_generation += 1
            self._requests.clear()
            self._pending_approval = None
            self._last_state = {**self._last_state, "status": "disconnected", "task": "Disconnected"}

    def state(self) -> dict[str, Any]:
        self._start_connection()
        with self._lock:
            state = {**self._last_state, "sessionId": self._session_id}
            state.pop("asyncForm", None)
            result = state.pop("result", None)
            if result:
                state["turnSummary"] = {"id": result["id"], "status": result["status"],
                                   "fileCount": len(result["files"]), "commandCount": len(result["commands"])}
            worker_alive = self._thread is not None and self._thread.is_alive()
            phase = "ready" if self._connected else (
                "reconnecting" if self._connection_enabled and worker_alive and state.get("threadId")
                else "connecting" if self._connection_enabled and worker_alive else "offline"
            )
            state["connection"] = {"phase": phase}
            if self._connected and self._start_supported:
                state["workspaces"] = list(dict.fromkeys(t["cwd"] for t in self._threads if t.get("cwd")))
            if not self._connected and self._connection_enabled and self._failure:
                state["connection"]["reason"] = self._failure
            if not self._connected:
                state["status"] = "disconnected"
                for field in ("pendingInput", "approvalText", "approvalRequest", "command"):
                    state.pop(field, None)
            state["messages"] = list(dict.fromkeys([*state.get("messages", []), *self._messages]))[-5:]
            waiting_threads = {r["params"].get("threadId") or self._active_thread_id for r in self._requests.values()}
            form = self._async_form()
            if form:
                waiting_threads.add(self._active_thread_id)
            state["threads"] = [
                {**thread, "status": "approval" if thread["id"] in waiting_threads else thread["status"]}
                for thread in state.get("threads", [])
            ]
            if not self._connected:
                state["threads"] = [{**thread, "status": "disconnected"} for thread in state["threads"]]
                return state
            self._pending_approval = self._current_request("approval")
            if self._pending_approval:
                state["status"] = "approval"
                state["approvalText"] = self._pending_approval.get("text") or "Approval needed"
                command = self._pending_approval.get("command")
                if command:
                    state["command"] = command
                state["approvalRequest"] = {"id": str(self._pending_approval["rpc_id"]), "method": self._pending_approval["method"]}
            pending_input = self._current_request("input")
            if pending_input:
                state["status"] = "approval"
                state["pendingInput"] = {"id": str(pending_input["rpc_id"]), "questions": pending_input["params"].get("questions", [])}
            elif form and not self._pending_approval:
                state["pendingInput"] = form
                state["status"] = "approval"
            return state

    def task_result(self, session_id, thread_id, turn_id):
        with self._lock:
            result = self._last_state.get("result")
            if (not session_id or not thread_id or not turn_id or not result or
                    session_id != self._session_id or thread_id != self._active_thread_id or
                    self._last_state.get("threadId") != thread_id or result["id"] != turn_id):
                raise ValueError("Task changed")
            return result

    def foreground(self, eco: bool):
        self._eco = eco
        self._foreground_until = time.monotonic() + 6

    def refresh_interval(self):
        if time.monotonic() < self._foreground_until:
            return 2.5
        if self._eco:
            return 60
        return 6 if self._active_turn_id or self._requests else 20

    def list_models(self, session_id: str):
        if not self._connected or not session_id or session_id != self._session_id:
            raise ValueError("Connection changed.")
        models = catalog(self._rpc("model/list", {"limit": 100}, timeout=8))
        with self._lock:
            if not self._connected or session_id != self._session_id:
                raise ValueError("Connection changed.")
            self._models = models
        return models

    def send_action(self, action: str, payload: str | None = None, session_id: str | None = None, options=None) -> dict[str, Any]:
        with self._lock:
            if session_id is not None and session_id != self._session_id:
                raise ValueError("Connection or chat changed. Refresh before sending an action.")
            if not self._connected:
                raise RuntimeError("Not connected. Nothing was sent; wait for recovery before sending again.")
            self._action_context.session_id = self._session_id
        try:
            if action == "approve":
                self._answer_approval(True, payload)
            elif action == "deny":
                self._answer_approval(False, payload)
            elif action == "answer" and payload:
                self._answer_input(json.loads(payload))
            elif action in {"answerForm", "dismissForm"} and payload:
                self._respond_to_form(json.loads(payload), action == "dismissForm")
            elif action == "pause":
                self._interrupt()
            elif action == "reply" and payload and payload.strip():
                if options:
                    self._send_reply(payload.strip(), turn_options(options, self._models))
                else:
                    self._send_reply(payload.strip())
            else:
                raise ValueError("Unknown or empty action.")
        finally:
            del self._action_context.session_id
        self._refresh_snapshot()
        return self.state()

    def start_chat(self, session_id: str, cwd: str, text: str, options=None) -> str:
        params = turn_options({**options, "mode": "plan"} if options and text.split()[:1] == ["/plan"] else options, self._models)
        parts = text.split(maxsplit=1)
        plan = bool(parts and parts[0] == "/plan")
        if plan:
            if len(parts) != 2:
                raise ValueError("Enter a task after /plan.")
            text = parts[1]
        with self._lock:
            if (not self._connected or session_id != self._session_id or self._starting_chat
                    or not self._start_supported or not cwd or not text.strip()
                    or not any(t.get("cwd") == cwd for t in self._threads)):
                raise ValueError("Check connection, workspace and message.")
            self._starting_chat = True
            self._action_context.session_id = session_id
        try:
            try:
                result = self._rpc("thread/start", {"cwd": cwd, "approvalPolicy": "on-request",
                                                     "approvalsReviewer": "user"}, timeout=12)
            except RpcError as exc:
                if exc.code == -32601:
                    self._start_supported = False
                raise
            thread = result["thread"]
            if not thread.get("id") or thread.get("cwd") != cwd:
                raise RuntimeError("Unexpected workspace. Message not sent.")
            turn = {"threadId": thread["id"], "input": [{"type": "text", "text": text}]}
            turn.update(params)
            if plan and not params:
                if not result.get("model"):
                    raise RuntimeError("Cannot start Plan mode without the selected model.")
                turn["collaborationMode"] = {"mode": "plan", "settings": {
                    "model": result["model"], "reasoning_effort": result.get("reasoningEffort"),
                    "developer_instructions": None,
                }}
            self._rpc("turn/start", turn, timeout=12)
            return thread["id"]
        finally:
            del self._action_context.session_id
            with self._lock:
                self._starting_chat = False

    def select_thread(self, thread_id: str) -> dict[str, Any]:
        connection = self.connect()
        if not connection["ok"]:
            self._add_event("error", "Connection", connection["message"], "failed")
            return self.state()
        selected_id = str(thread_id or "").strip()
        if not selected_id:
            self._add_message("No chat selected.")
            return self.state()
        with self._lock:
            self._session_id = uuid.uuid4().hex
            self._selection_generation += 1
            generation = self._selection_generation
            if self._active_thread_id != selected_id:
                self._live_items = []
                self._stream_items = {}
                self._stream_item = None
                self._messages = []
            self._active_thread_id = selected_id
            self._read_only_selection = True
            self._active_turn_id = None
            self._pending_approval = None
        deadline = time.monotonic() + 20
        while not self._refresh_snapshot(resume_unloaded=False):
            with self._lock:
                if generation != self._selection_generation:
                    raise RuntimeError("The chat selection changed while loading.")
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not self._refresh_finished.wait(remaining):
                break
        with self._lock:
            if generation != self._selection_generation:
                raise RuntimeError("The chat selection changed while loading.")
            if self._last_state.get("threadId") != selected_id:
                self._selection_generation += 1
                self._active_thread_id = self._last_state.get("threadId") or None
                self._active_turn_id = None
                self._turn_refresh_required = True
                self._read_only_selection = True
                raise RuntimeError("Could not load the selected chat. Try again.")
        return self.state()

    def item_detail(self, session_id: str, thread_id: str, item_id: str, path: str | None = None) -> str:
        with self._lock:
            if (not self._connected or session_id != self._session_id or not item_id
                    or thread_id != self._active_thread_id or thread_id != self._last_state.get("threadId")):
                raise ValueError("Connection or chat changed.")
            return self._mapper.detail(self._history.item(thread_id, item_id), path)

    def load_history(self, thread_id: str, cursor: str) -> dict[str, Any]:
        with self._lock:
            if thread_id != self._active_thread_id:
                raise ValueError("The selected chat has changed.")
        self._history.load_older(thread_id, cursor)
        self._refresh_snapshot(resume_unloaded=False)
        return self.state()

    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                self._connect_socket()
                if self._stop.is_set():
                    self._transport.close()
                    return
                with self._lock:
                    self._connected = False
                    self._error = "Initializing Codex App Server connection..."
                self._rpc("initialize", {
                    "clientInfo": {
                        "name": "codex-remote-decky",
                        "title": "Codex Remote",
                        "version": __version__,
                    },
                    "capabilities": {"experimentalApi": True, "requiredHumanApproval": True},
                }, timeout=8)
                self._send_json({"method": "initialized", "params": {}})
                if self._refresh_snapshot(force=True) is False:
                    raise RuntimeError("Chat state is still loading")
                with self._lock:
                    if self._stop.is_set():
                        return
                    self._connected = True
                    self._failure = None
                    self._error = ""
                last_refresh = time.monotonic()
                while not self._stop.is_set():
                    try:
                        self._receive_once(timeout=1.0)
                    except socket.timeout:
                        pass
                    if time.monotonic() - last_refresh >= self.refresh_interval() and not self._stop.is_set():
                        self._refresh_snapshot(resume_unloaded=False)
                        last_refresh = time.monotonic()
            except Exception as exc:
                with self._lock:
                    if self._stop.is_set():
                        return
                    self._connected = False
                    self._session_id = uuid.uuid4().hex
                    self._selection_generation += 1
                    self._active_turn_id = None
                    self._turn_refresh_required = True
                    self._turn_generation += 1
                    self._requests.clear()
                    self._pending_approval = None
                    self._read_only_selection = True
                    self._live_items = []
                    self._stream_items = {}
                    self._stream_item = None
                    for pending in self._pending.values():
                        pending["error"] = {"code": -32000, "message": "App Server connection lost"}
                        pending["event"].set()
                    if isinstance(exc, AuthorizationRequired):
                        self._failure, self._error = "auth", "Check ChatGPT authorization in Settings."
                    elif isinstance(exc, HostStreamLost):
                        self._failure, self._error = "host", "PC stream ended. Check Codex on your PC."
                    elif isinstance(exc, (ConnectionError, socket.gaierror, TimeoutError)):
                        self._failure, self._error = "network", "Connection interrupted. Check your network."
                    else:
                        self._failure, self._error = "unknown", "Connection failed. Run diagnostics in Settings."
                    if not self._last_state.get("threadId"):
                        self._last_state["transcript"] = [
                            {
                                "id": "connection-error",
                                "kind": "error",
                                "title": "Connection",
                                "body": self._error,
                                "status": "failed",
                            }
                        ]
                    self._last_state.update(status="disconnected", task="Connection lost. Reconnecting...",
                                            messages=[self._error])
                    self._last_state["threads"] = [{**thread, "status": "disconnected"}
                                                   for thread in self._last_state.get("threads", [])]
                    for field in ("pendingInput", "approvalText", "approvalRequest", "command"):
                        self._last_state.pop(field, None)
                self._transport.close()
                self._stop.wait(2)

    def _connect_socket(self) -> None:
        if self._relay_auth is None:
            raise RuntimeError("Relay account storage is not initialized")
        headers, enrollment, key = self._relay_auth.connection()
        self._transport = RelayTransport()
        self._transport.connect_relay(headers, enrollment, key, self._settings["relayEnvironmentId"])

    def _rpc(self, method: str, params: dict[str, Any] | None = None, timeout: float = 6) -> Any:
        with self._lock:
            request_id = self._next_id
            self._next_id += 1
            event = threading.Event()
            self._pending[request_id] = {"event": event}
        try:
            self._send_json({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}})
            if threading.current_thread() is self._thread:
                deadline = time.monotonic() + timeout
                while not event.is_set() and time.monotonic() < deadline:
                    try:
                        self._receive_once(timeout=min(0.2, max(0.01, deadline - time.monotonic())))
                    except socket.timeout:
                        pass
            else:
                event.wait(timeout)
            if not event.is_set():
                raise TimeoutError(f"{method} timed out")
        finally:
            with self._lock:
                result = self._pending.pop(request_id)
        if "error" in result:
            error = result["error"]
            raise RpcError(error) if isinstance(error, dict) else RuntimeError(error)
        return result.get("result")

    def _receive_once(self, timeout: float = 1.0) -> None:
        try:
            opcode, payload = self._transport.receive_frame(timeout)
        except (HostStreamLost, AuthorizationRequired):
            raise
        except (RuntimeError, ValueError) as exc:
            # A closed socket or broken frame sequence is not an RPC rejection.
            raise ConnectionError("Relay stream interrupted") from exc
        if opcode == 0x8:
            raise ConnectionError("WebSocket closed by server.")
        if opcode == 0x9:
            self._transport.send_frame(0xA, payload)
            return
        if opcode != 0x1:
            return
        message = json.loads(payload.decode("utf-8"))
        self._handle_message(message)

    def _handle_message(self, message: dict[str, Any]) -> None:
        if "id" in message and ("result" in message or "error" in message):
            with self._lock:
                pending = self._pending.get(message["id"])
                if pending:
                    if "error" in message:
                        pending["error"] = message["error"]
                    else:
                        pending["result"] = message.get("result")
                    pending["event"].set()
            return

        method = message.get("method")
        params = message.get("params") or {}
        if "id" in message and method:
            if method in {
                "item/commandExecution/requestApproval",
                "item/fileChange/requestApproval",
                "item/permissions/requestApproval",
                "execCommandApproval",
                "applyPatchApproval",
            }:
                self._store_approval(message["id"], method, params)
            elif method == "item/tool/requestUserInput":
                with self._lock:
                    self._requests[str(message["id"])] = {"rpc_id": message["id"], "kind": "input", "method": method, "params": params}
            elif method == "account/chatgptAuthTokens/refresh":
                self._send_json({"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32001, "message": "Please refresh auth in Codex App on PC."}})
            else:
                self._send_json({"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32601, "message": f"Unsupported request: {method}"}})
            return

        if method:
            self._handle_notification(method, params)

    def _handle_notification(self, method: str, params: dict[str, Any]) -> None:
        thread_id = params.get("threadId")
        if method == "serverRequest/resolved":
            with self._lock:
                self._requests.pop(str(params.get("requestId")), None)
            return
        if method == "turn/completed":
            with self._lock:
                completed_turn = (params.get("turn") or {}).get("id")
                self._requests = {
                    key: pending for key, pending in self._requests.items()
                    if pending["params"].get("threadId") != thread_id
                    or pending["params"].get("turnId") != completed_turn
                    or (pending["kind"] == "input" and not pending["params"].get("isBlocking", True))
                }
        if thread_id and self._active_thread_id and thread_id != self._active_thread_id:
            return
        if method == "thread/status/changed":
            self._active_thread_id = params.get("threadId") or self._active_thread_id
            self._refresh_snapshot()
        elif method == "turn/started":
            with self._lock:
                self._active_thread_id = params.get("threadId") or self._active_thread_id
                turn = params.get("turn") or {}
                self._active_turn_id = turn.get("id") or params.get("turnId") or self._active_turn_id
                self._turn_generation += 1
                self._last_state = {**self._last_state, "status": "working"}
            self._add_event("event", "Turn started", "Codex started working.", "running")
        elif method == "turn/completed":
            with self._lock:
                self._active_turn_id = None
                self._turn_generation += 1
                self._pending_approval = None
                self._last_state = {**self._last_state, "status": "idle"}
            self._finish_stream_item()
            self._add_event("event", "Turn completed", "Codex finished the turn.", "completed")
            self._refresh_snapshot()
        elif method in {"item/started", "item/completed"}:
            item = self._transcript_item(params.get("item") or {})
            if item:
                item["status"] = item.get("status") or ("completed" if method == "item/completed" else "running")
                self._upsert_live_item(item)
                if method == "item/completed":
                    self._stream_items.pop(item["id"], None)
        elif method in {"item/agentMessage/delta", "item/reasoning/summaryTextDelta", "item/reasoning/textDelta", "item/plan/delta", "item/commandExecution/outputDelta"}:
            self._handle_item_delta(method, params)
        elif method in {"agent/message/delta", "reasoning/summary/text/delta", "reasoning/text/delta"}:
            text = params.get("delta") or params.get("text")
            if text:
                kind = "reasoning" if "reasoning" in method else "assistant"
                self._append_stream_delta(kind, str(text))
        elif method == "error":
            self._add_event("error", "Codex error", params.get("message") or "Codex App Server error.", "failed")
        elif method == "account/login/completed":
            if params.get("success"):
                self._add_event("event", "ChatGPT", "Login completed.", "completed")
            else:
                self._add_event("error", "ChatGPT", f"Login failed: {params.get('error') or 'unknown error'}", "failed")
        elif method == "account/updated":
            mode = params.get("authMode") or "signed out"
            plan = params.get("planType")
            self._add_event("event", "Account", f"{mode}{f' ({plan})' if plan else ''}", "completed")

    def _refresh_snapshot(self, force: bool = False, resume_unloaded: bool = True) -> bool:
        with self._lock:
            if self._refreshing:
                return False
            self._refreshing = True
            self._refresh_finished.clear()
        try:
            self._refresh_snapshot_inner(force, resume_unloaded)
            return True
        finally:
            with self._lock:
                self._refreshing = False
                self._refresh_finished.set()

    def _refresh_snapshot_inner(self, force: bool, resume_unloaded: bool) -> None:
        if not force and not self._connected:
            return
        generation = self._selection_generation
        turn_generation = self._turn_generation
        try:
            loaded = self._rpc("thread/loaded/list", {"limit": 10}, timeout=4)
            loaded_ids = loaded.get("data") or []
            listed = self._rpc("thread/list", {"limit": 50, "archived": False, "sortKey": "updated_at", "sortDirection": "desc"}, timeout=5)
            threads = listed.get("data") or []
            listed_ids = [str(thread.get("id")) for thread in threads if thread.get("id")]
            candidate_ids: list[str] = []
            if self._active_thread_id:
                candidate_ids.append(self._active_thread_id)
            candidate_ids.extend(str(thread_id) for thread_id in loaded_ids if thread_id)
            candidate_ids.extend(listed_ids)
            candidate_ids = list(dict.fromkeys(candidate_ids))
            if not candidate_ids:
                self._publish_snapshot({
                    "status": "idle",
                    "thread": "No threads",
                    "threadId": "",
                    "threads": [],
                    "task": "Connected to Codex App Server",
                    "transcript": [
                        {
                            "id": "no-threads",
                            "kind": "system",
                            "title": "No chats",
                            "body": "No Codex threads were found.",
                            "status": "",
                        }
                    ],
                    "messages": ["No Codex threads were found."],
                }, generation)
                return

            thread_id = None
            for candidate_id in candidate_ids:
                if candidate_id in loaded_ids:
                    thread_id = candidate_id
                    break
                if (not resume_unloaded or self._read_only_selection) and candidate_id == self._active_thread_id:
                    thread_id = candidate_id
                    break
                try:
                    self._rpc("thread/resume", {"threadId": candidate_id, "excludeTurns": True}, timeout=8)
                except RuntimeError as exc:
                    if "active writer" in str(exc).lower():
                        continue
                    raise
                loaded_ids.append(candidate_id)
                thread_id = candidate_id
                break

            summaries = self._thread_summaries(threads, loaded_ids)
            if not thread_id:
                self._publish_snapshot({
                    "status": "idle",
                    "thread": "No available chats",
                    "threadId": "",
                    "threads": summaries,
                    "task": "Chats are open in another Codex client",
                    "transcript": [
                        {
                            "id": "active-writer",
                            "kind": "system",
                            "title": "Chats are busy",
                            "body": "Choose a chat that is not currently open in another Codex client.",
                            "status": "",
                        }
                    ],
                    "messages": ["No chat is currently available for remote control."],
                }, generation)
                return

            thread = self._history.read(thread_id)
            title = self._thread_title(thread)
            status = self._status_from_thread(thread)
            transcript = self._transcript_from_thread(thread)
            form = self._latest_form(thread)
            last_turn = (thread.get("turns") or [{}])[-1]
            result = summary(last_turn)
            completed_ids = {str(item.get("id")) for turn in thread.get("turns", []) if turn.get("status") != "inProgress" for item in turn.get("items", [])}
            messages = [item.get("body", "") for item in transcript if item.get("body")]
            if thread_id and not any(item["id"] == thread_id for item in summaries):
                summaries.insert(0, self._thread_summary(thread, loaded_ids))
            summaries = [
                {**item, "active": item["id"] == thread_id}
                for item in summaries
            ]
            with self._lock:
                if generation != self._selection_generation:
                    return
                self._active_thread_id = thread_id
                # Notifications received during the read are newer than its snapshot.
                if turn_generation == self._turn_generation:
                    self._active_turn_id = self._find_active_turn_id(thread)
                else:
                    status = "working" if self._active_turn_id else "idle"
                self._turn_refresh_required = False
                summaries = [{**item, "status": status} if item["id"] == thread_id else item for item in summaries]
                self._threads = summaries
                self._live_items = [item for item in self._live_items if item["id"] not in completed_ids]
                transcript = self._merge_items(transcript, self._live_items)
                if self._stream_item:
                    transcript = self._merge_items(transcript, [self._stream_item])
                messages = (messages + self._messages)[-5:]
                self._last_state = {
                    "status": status,
                    "asyncForm": form,
                    "result": result,
                    "thread": str(title)[:60],
                    "threadId": thread_id,
                    "historyCursor": self._history.cursor(thread_id),
                    "threads": summaries,
                    "task": self._task_from_thread(thread, status),
                    "transcript": transcript or [
                        {"id": "connected", "kind": "system", "title": "Connected", "body": "Connected to Codex App Server.", "status": "completed"}
                    ],
                    "messages": messages or ["Connected to Codex App Server."],
                }
        except Exception as exc:
            # Only the reader can retire a broken connection. A post-action
            # refresh on a caller thread must not invalidate an acknowledged send.
            if force or (threading.current_thread() is self._thread and
                         isinstance(exc, (OSError, HostStreamLost, AuthorizationRequired))):
                raise
            self._add_message(f"Refresh failed: {exc}")

    def _publish_snapshot(self, snapshot: dict[str, Any], generation: int) -> None:
        with self._lock:
            if generation == self._selection_generation:
                self._last_state = snapshot

    def _refresh_turn_if_needed(self) -> None:
        with self._lock:
            if not self._turn_refresh_required or not self._active_thread_id:
                return
            thread_id = self._active_thread_id
            generation = self._selection_generation
            turn_generation = self._turn_generation
        thread = self._history.read(thread_id)
        with self._lock:
            if generation != self._selection_generation:
                raise RuntimeError("The selected chat changed. Try again.")
            if turn_generation == self._turn_generation:
                self._active_turn_id = self._find_active_turn_id(thread)
            self._turn_refresh_required = False

    def _thread_summaries(self, threads: list[dict[str, Any]], loaded_ids: list[str]) -> list[dict[str, Any]]:
        summaries = [self._thread_summary(thread, loaded_ids) for thread in threads if thread.get("id")]
        loaded_missing = [thread_id for thread_id in loaded_ids if thread_id and not any(item["id"] == thread_id for item in summaries)]
        for thread_id in loaded_missing:
            try:
                data = self._rpc("thread/read", {"threadId": thread_id, "includeTurns": False}, timeout=3)
                thread = data.get("thread") or {"id": thread_id}
            except Exception:
                thread = {"id": thread_id, "preview": "Loaded Codex chat"}
            summaries.insert(0, self._thread_summary(thread, loaded_ids))
        return summaries[:50]

    def _thread_summary(self, thread: dict[str, Any], loaded_ids: list[str]) -> dict[str, Any]:
        thread_id = str(thread.get("id") or "")
        status = self._status_from_thread(thread)
        return {
            "id": thread_id,
            "title": self._thread_title(thread),
            "status": status,
            "active": thread_id == self._active_thread_id,
            "loaded": thread_id in loaded_ids,
            "updatedAt": thread.get("updatedAt") or 0,
            "cwd": thread.get("cwd") if isinstance(thread.get("cwd"), str) else "",
        }

    def _thread_title(self, thread: dict[str, Any]) -> str:
        return self._mapper.thread_title(thread)

    def _clean_thread_title(self, value: str) -> str:
        return self._mapper.clean_thread_title(value)

    def _store_approval(self, request_id: int | str, method: str, params: dict[str, Any]) -> None:
        command = params.get("command") or params.get("reason")
        if not command and params.get("fileChanges"):
            command = "Apply proposed file changes"
        text = "Approval needed"
        if "commandExecution" in method or method == "execCommandApproval":
            text = "Run command?"
        elif "fileChange" in method or method == "applyPatchApproval":
            text = "Apply file changes?"
        elif "permissions" in method:
            text = "Grant permissions?"
            command = json.dumps(params.get("permissions") or {}, ensure_ascii=False, indent=2)
        with self._lock:
            self._pending_approval = {
                "rpc_id": request_id,
                "method": method,
                "params": params,
                "text": text,
                "command": command,
                "kind": "approval",
            }
            self._requests[str(request_id)] = self._pending_approval
        if not params.get("threadId") or params["threadId"] == self._active_thread_id:
            self._add_event("approval", text, str(command or "Approval needed"), "pending")

    def _current_request(self, kind: str) -> dict[str, Any] | None:
        return next((r for r in self._requests.values() if r["kind"] == kind and r["params"].get("threadId", self._active_thread_id) == self._active_thread_id), None)

    @staticmethod
    def _latest_form(thread: dict) -> dict | None:
        # Async questions are persisted agent messages, not outstanding RPCs.
        turns = thread.get("turns") or []
        if not turns or turns[-1].get("status") not in {"inProgress", "completed"}:
            return None
        for item in reversed(turns[-1].get("items") or []):
            if item.get("type") in {"userMessage", "plan"} or item.get("isSteer"):
                return None
            if item.get("type") != "agentMessage":
                continue
            raw = item.get("questions")
            if item.get("delivery") != "async" or not item.get("id") or not isinstance(raw, list) or not raw:
                return None
            questions = []
            for index, question in enumerate(raw):
                if not isinstance(question, dict) or not isinstance(question.get("title"), str) or not question["title"].strip():
                    return None
                options = question.get("options") or []
                if not isinstance(options, list) or not all(isinstance(s, str) and s.strip() for s in options):
                    return None
                labels = dict.fromkeys(s.strip() for s in options)
                questions.append({"id": str(index), "header": "", "question": question["title"],
                                  "options": [{"label": label} for label in labels]})
            return {"id": item["id"], "questions": questions, "async": True}
        return None

    def _async_form(self) -> dict | None:
        form = self._last_state.get("asyncForm")
        thread = self._active_thread_id
        if not form or not thread or thread != self._last_state.get("threadId") or (thread, form["id"]) in self._dismissed_forms:
            return None
        return form

    def _respond_to_form(self, payload: dict, dismiss: bool) -> None:
        with self._lock:
            form = self._async_form()
            if not form or payload.get("requestId") != form["id"] or self._current_request("input") or self._current_request("approval"):
                raise ValueError("This question is no longer active.")
            key = (self._active_thread_id, form["id"])
            if dismiss:
                self._dismissed_forms.add(key)
                return
            answers = payload.get("answers")
            if not isinstance(answers, dict) or set(answers) != {q["id"] for q in form["questions"]}:
                raise ValueError("Answer every question before submitting.")
            lines = []
            for q in form["questions"]:
                entry = answers[q["id"]]
                values = entry.get("answers") if isinstance(entry, dict) else None
                if not isinstance(values, list) or len(values) != 1 or not isinstance(values[0], str) or not values[0].strip():
                    raise ValueError("Invalid answer.")
                if q["options"] and values[0] not in [o["label"] for o in q["options"]]:
                    raise ValueError("Unknown option.")
                lines.append(values[0])
            self._dismissed_forms.add(key)
        try:
            self._send_reply(lines[0] if len(lines) == 1 else "\n".join(f"{i}. {v}" for i, v in enumerate(lines, 1)))
        except Exception:
            with self._lock:
                self._dismissed_forms.discard(key)
            raise

    def _answer_approval(self, approved: bool, request_id: str | None = None) -> None:
        with self._lock:
            approval = self._requests.get(request_id) if request_id else None
            if not approval or approval["kind"] != "approval" or approval["params"].get("threadId", self._active_thread_id) != self._active_thread_id:
                raise ValueError("Approval is no longer pending in this chat.")
            result = approval_result(approval["method"], approved, approval["params"])
            self._send_json({"jsonrpc": "2.0", "id": approval["rpc_id"], "result": result})
            self._requests.pop(str(approval["rpc_id"]), None)
            self._pending_approval = None
        self._add_event("approval", "Approval answered", "Approved from Steam Deck." if approved else "Denied from Steam Deck.", "completed" if approved else "denied")

    def _answer_input(self, payload: dict[str, Any]) -> None:
        request_id = str(payload.get("requestId") or "")
        with self._lock:
            pending = self._requests.get(request_id)
            if not pending or pending["kind"] != "input" or pending["params"].get("threadId") != self._active_thread_id:
                raise ValueError("Question is no longer pending in this chat.")
            answers = payload.get("answers")
            expected = {q["id"] for q in pending["params"].get("questions", [])}
            if not isinstance(answers, dict) or set(answers) != expected:
                raise ValueError("Answer every question before submitting.")
            for answer in answers.values():
                values = answer.get("answers") if isinstance(answer, dict) else None
                if not isinstance(values, list) or not values or not all(isinstance(v, str) and v.strip() for v in values):
                    raise ValueError("Answers must contain non-empty text.")
            self._send_json({"jsonrpc": "2.0", "id": pending["rpc_id"], "result": {"answers": answers}})
            self._requests.pop(request_id, None)

    @staticmethod
    def _merge_items(base: list[dict[str, Any]], updates: list[dict[str, Any]]) -> list[dict[str, Any]]:
        merged = {item["id"]: item for item in base}
        merged.update({item["id"]: item for item in updates})
        return list(merged.values())

    def _upsert_live_item(self, item: dict[str, Any]) -> None:
        with self._lock:
            self._live_items = self._merge_items(self._live_items, [item])[-200:]
            self._last_state["transcript"] = self._merge_items(self._last_state.get("transcript") or [], [item])

    def _handle_item_delta(self, method: str, params: dict[str, Any]) -> None:
        delta = params.get("delta")
        if not isinstance(delta, str) or not delta:
            return
        item_id = str(params.get("itemId") or f"stream-{method}")
        kind = "reasoning" if "reasoning" in method else "command" if "commandExecution" in method else "plan" if "/plan/" in method else "assistant"
        with self._lock:
            item = self._stream_items.get(item_id)
            if not item:
                started = next((i for i in self._live_items if i["id"] == item_id), None)
                prefix = (started["body"] + "\n\n") if started and kind == "command" else ""
                item = self._feed_item(item_id, kind, {"assistant": "Codex", "reasoning": "Reasoning", "command": "Command", "plan": "Plan"}[kind], prefix, "streaming")
            item = {**item, "body": item["body"] + delta}
            self._stream_items[item_id] = item
            self._upsert_live_item(item)

    def _send_reply(self, text: str, options=None) -> None:
        if not self._active_thread_id:
            self._refresh_snapshot()
        if not self._active_thread_id:
            raise RuntimeError("No active Codex thread.")
        self._refresh_turn_if_needed()
        with self._lock:
            thread_id, turn_id = self._active_thread_id, self._active_turn_id
            turn_generation = self._turn_generation
            read_only = self._read_only_selection
        if read_only:
            self._rpc("thread/resume", {"threadId": thread_id, "excludeTurns": True}, timeout=8)
            with self._lock:
                if thread_id != self._active_thread_id:
                    raise RuntimeError("The selected chat changed. Try again.")
                self._read_only_selection = False
                turn_id = self._active_turn_id
                turn_generation = self._turn_generation
        input_items = [{"type": "text", "text": text}]
        if turn_id:
            if options:
                raise ValueError("Task already started. Model cannot be changed while steering.")
            self._rpc("turn/steer", {"threadId": thread_id, "expectedTurnId": turn_id, "input": input_items}, timeout=8)
        else:
            result = self._rpc("turn/start", {"threadId": thread_id, "input": input_items, **(options or {})}, timeout=8)
            turn = (result or {}).get("turn") or {}
            with self._lock:
                if thread_id == self._active_thread_id and turn_generation == self._turn_generation:
                    self._active_turn_id = turn.get("id") or (result or {}).get("turnId")
                    self._turn_generation += 1
        # History and item notifications carry the authoritative user item ID.
        # A synthetic local item would remain beside that item after refresh.

    def _interrupt(self) -> None:
        self._refresh_turn_if_needed()
        with self._lock:
            thread_id, turn_id = self._active_thread_id, self._active_turn_id
        if thread_id and turn_id:
            self._rpc("turn/interrupt", {"threadId": thread_id, "turnId": turn_id}, timeout=5)
            with self._lock:
                if thread_id == self._active_thread_id and turn_id == self._active_turn_id:
                    self._active_turn_id = None
                    self._turn_generation += 1
                    self._add_event("event", "Pause", "Pause requested from Steam Deck.", "pending")
        else:
            self._add_event("event", "Pause", "No active turn to pause.", "")

    def _status_from_thread(self, thread: dict[str, Any]) -> str:
        raw = thread.get("status")
        status_type = raw.get("type") if isinstance(raw, dict) else raw
        if status_type == "active":
            if isinstance(raw, dict) and any(flag in {"waitingOnApproval", "waitingOnUserInput"} for flag in raw.get("activeFlags", [])):
                return "approval"
            return "working"
        if status_type == "idle":
            return "idle"
        if status_type == "systemError":
            return "disconnected"
        return "idle"

    def _task_from_thread(self, thread: dict[str, Any], status: str) -> str:
        if self._pending_approval:
            return self._pending_approval.get("text") or "Approval needed"
        if status == "working":
            active_item = self._latest_transcript_item(thread, {"command", "tool", "assistant", "plan", "reasoning"})
            if active_item:
                title = active_item.get("title") or "Codex"
                body = self._one_line(active_item.get("body") or "")
                return f"{title}: {body}" if body else f"{title} is running"
            return "Codex is working"
        latest_item = self._latest_transcript_item(thread, {"assistant", "command", "tool", "file", "plan", "user"})
        if latest_item:
            title = latest_item.get("title") or "Codex"
            body = self._one_line(latest_item.get("body") or "")
            if body:
                return f"Last: {title} - {body}"
        return "Connected to Codex App Server"

    def _latest_transcript_item(self, thread: dict[str, Any], kinds: set[str]) -> dict[str, Any] | None:
        return self._mapper.latest_transcript_item(thread, kinds)

    def _one_line(self, value: str) -> str:
        cleaned = " ".join(str(value).split())
        return self._truncate(cleaned, 90)

    def _find_active_turn_id(self, thread: dict[str, Any]) -> str | None:
        for turn in reversed(thread.get("turns") or []):
            if turn.get("status") == "inProgress":
                return turn.get("id")
        return None

    def _transcript_from_thread(self, thread: dict[str, Any]) -> list[dict[str, Any]]:
        return self._mapper.transcript_from_thread(thread)

    def _transcript_item(self, item: dict[str, Any]) -> dict[str, Any] | None:
        return self._mapper.item_to_transcript(item)

    def _item_text(self, item: dict[str, Any]) -> str | None:
        item_type = item.get("type")
        if item_type in {"userMessage", "agentMessage", "assistantMessage"}:
            text = item.get("text") or item.get("message")
            if text:
                prefix = "You" if item_type == "userMessage" else "Codex"
                return f"{prefix}: {str(text).strip()[:180]}"
        if item_type in {"commandExecution", "execCommand"}:
            command = item.get("command") or item.get("cmd")
            status = item.get("status")
            if command:
                return f"Command {status}: {command}"
        if item_type == "planUpdate":
            return "Plan updated"
        return None

    def _user_message_text(self, item: dict[str, Any]) -> str:
        return self._mapper.user_message_text(item)

    def _tool_body(self, item: dict[str, Any]) -> str:
        return self._mapper.tool_body(item)

    def _feed_item(self, item_id: str, kind: str, title: str, body: str, status: str) -> dict[str, Any]:
        return self._mapper.feed_item(item_id, kind, title, body, status)

    def _append_stream_delta(self, kind: str, delta: str) -> None:
        if not delta:
            return
        with self._lock:
            title = "Reasoning" if kind == "reasoning" else "Codex"
            if not self._stream_item or self._stream_item.get("kind") != kind:
                self._finish_stream_item_locked()
                self._stream_item = self._feed_item(f"stream-{time.time_ns()}", kind, title, "", "streaming")
            body = self._truncate(f"{self._stream_item.get('body', '')}{delta}", 1600)
            self._stream_item = {**self._stream_item, "body": body}
            self._last_state["transcript"] = self._merge_items(self._last_state.get("transcript") or [], [self._stream_item])
            if self._stream_item["body"].strip():
                self._last_state["messages"] = [self._stream_item["body"][-220:]]

    def _finish_stream_item(self) -> None:
        with self._lock:
            self._finish_stream_item_locked()

    def _finish_stream_item_locked(self) -> None:
        if not self._stream_item:
            return
        finished = dict(self._stream_item)
        finished["status"] = "completed"
        self._live_items.append(finished)
        self._live_items = self._live_items[-20:]
        self._stream_item = None

    def _add_event(self, kind: str, title: str, body: str, status: str) -> None:
        item = self._feed_item(f"event-{time.time_ns()}", kind, title, body, status)
        with self._lock:
            self._live_items.append(item)
            self._live_items = self._live_items[-20:]
            # Only cap the live cache above. The displayed pages hold the reader's scroll anchor.
            self._last_state["transcript"] = [*(self._last_state.get("transcript") or []), item]
        self._add_message(f"{title}: {body}" if body else title)

    def _truncate(self, value: str, limit: int) -> str:
        return self._mapper.truncate(value, limit)

    def _humanize(self, value: str) -> str:
        return self._mapper.humanize(value)

    def _add_message(self, message: str) -> None:
        if not message:
            return
        with self._lock:
            self._messages.append(message[:220])
            self._messages = self._messages[-8:]

    def _send_json(self, payload: dict[str, Any]) -> None:
        # A mutation may perform reads before dispatch; reject a context changed
        # during those reads rather than sending into the newly selected chat.
        expected = getattr(self._action_context, "session_id", None)
        with self._lock:
            if expected is not None and (expected != self._session_id or not self._connected):
                raise RuntimeError("Connection or chat changed before dispatch. Nothing was retried.")
            self._transport.send_json(payload)

import os
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

import decky_plugin
from py_modules.codex_remote.application.codex_session import CodexSession
from py_modules.codex_remote.domain.defaults import DISCONNECTED_STATE
from py_modules.codex_remote.domain.models import computer_selected, normalize_settings
from py_modules.codex_remote.infrastructure.settings_store import SettingsStore
from py_modules.codex_remote.infrastructure.relay_auth import RelayAuth


class Plugin:
    _relay_auth = None
    _client = CodexSession()

    async def _main(self) -> None:
        decky_plugin.logger.info("Codex Remote backend started")
        Plugin._client._relay_auth = Plugin._relay(self)
        Plugin._client.configure(Plugin._read_settings(self))

    async def _unload(self) -> None:
        Plugin._client.disconnect()
        if Plugin._relay_auth:
            Plugin._relay_auth.close()
        decky_plugin.logger.info("Codex Remote backend unloaded")

    async def get_settings(self) -> dict[str, Any]:
        return Plugin._read_settings(self)

    async def set_settings(self, settings: dict[str, Any]) -> dict[str, Any]:
        previous = Plugin._read_settings(self)
        next_settings = Plugin._settings_store(self).write(settings)
        if next_settings["relayEnvironmentId"] != previous["relayEnvironmentId"]:
            Plugin._reset_client(self, next_settings)
        else:
            Plugin._client.configure(next_settings)
        return next_settings

    async def get_state(self) -> dict[str, Any]:
        settings = Plugin._read_settings(self)
        if not computer_selected(settings):
            return {**DISCONNECTED_STATE, "sessionId": Plugin._client.session_id}
        Plugin._client.configure(settings)
        return Plugin._client.state()

    async def get_diagnostics(self) -> dict[str, Any]:
        state = Plugin._relay(self).status()
        checks = [{"id": "relay-account", "label": "ChatGPT account", "status": "ok" if state["hasAccount"] else "failed", "message": "Signed in" if state["hasAccount"] else "Sign in to ChatGPT"},
                  {"id": "relay-authorization", "label": "Deck authorization", "status": "ok" if state["authorized"] else "failed", "message": "Authorized" if state["authorized"] else "Authorize this Deck"}]
        try:
            hosts = Plugin._relay(self).environments()
            selected = Plugin._read_settings(self)["relayEnvironmentId"]
            online = any(host["id"] == selected and host["online"] for host in hosts)
            checks.append({"id": "relay-host", "label": "Paired PC", "status": "ok" if online else "failed", "message": "PC is online" if online else "Pair, select and wake your PC"})
        except Exception as exc:
            checks.append({"id": "relay-host", "label": "Relay service", "status": "failed", "message": str(exc)})
        return {"ok": all(check["status"] == "ok" for check in checks), "checks": checks}

    async def connect(self) -> dict[str, Any]:
        settings = Plugin._read_settings(self)
        Plugin._client.configure(settings)
        Plugin._client._relay_auth = Plugin._relay(self)
        return Plugin._client.connect()

    async def get_relay(self) -> dict[str, Any]:
        return {**Plugin._relay(self).status(), "selectedPC": Plugin._read_settings(self)["relayEnvironmentId"]}

    async def choose_pc(self, computer_id: str, scope: str) -> dict[str, Any]:
        relay = Plugin._relay(self)
        if not scope or scope != relay.status().get("draftScope"):
            raise ValueError("Authorization changed. Refresh the PC list.")
        if not any(pc["id"] == computer_id and pc["online"] for pc in relay.environments()):
            raise ValueError("PC is offline or no longer paired.")
        if scope != relay.status().get("draftScope"):
            raise ValueError("Authorization changed. Refresh the PC list.")
        settings = await self.set_settings({**Plugin._read_settings(self), "relayEnvironmentId": computer_id})
        client = Plugin._client
        client._relay_auth = relay
        error = client.begin_connect()
        if error:
            raise RuntimeError(error)
        return settings

    async def relay_login(self, kind: str) -> dict[str, Any]:
        try:
            if kind == "account":
                settings = Plugin._read_settings(self)
                settings = Plugin._settings_store(self).write({**settings, "relayEnvironmentId": ""})
                Plugin._reset_client(self, settings)
            return Plugin._relay(self).start_login(kind)
        except Exception as exc:
            return {**Plugin._relay(self).status(), "ok": False, "message": str(exc)}

    async def relay_callback(self, url: str) -> dict[str, Any]:
        try:
            return Plugin._relay(self).complete_callback(url)
        except Exception as exc:
            return {**Plugin._relay(self).status(), "ok": False, "message": str(exc)}

    async def relay_cancel(self) -> dict[str, Any]:
        return Plugin._relay(self).cancel_login()

    async def relay_computers(self) -> dict[str, Any]:
        try:
            return {"ok": True, "computers": Plugin._relay(self).environments()}
        except Exception as exc:
            return {"ok": False, "computers": [], "message": str(exc)}

    async def relay_pair(self, code: str) -> dict[str, Any]:
        try:
            return Plugin._relay(self).pair(code)
        except Exception as exc:
            return {**Plugin._relay(self).status(), "ok": False, "message": str(exc)}

    async def relay_revoke(self) -> dict[str, Any]:
        Plugin._reset_client(self, Plugin._read_settings(self))
        try:
            return Plugin._relay(self).revoke()
        except Exception as exc:
            return {**Plugin._relay(self).status(), "ok": False, "message": str(exc)}

    def _reset_client(self, settings: dict[str, Any]) -> None:
        # Never reuse an old worker or its cached data across identity/PC boundaries.
        Plugin._client.disconnect()
        client = CodexSession()
        client._relay_auth = Plugin._relay(self)
        client.configure(settings)
        client.disconnect()  # A new context requires an explicit Connect action.
        Plugin._client = client

    def _relay(self) -> RelayAuth:
        if Plugin._relay_auth is None:
            Plugin._relay_auth = RelayAuth(Plugin._settings_path(self).parent / "relay")
        return Plugin._relay_auth

    async def disconnect(self) -> dict[str, Any]:
        Plugin._client.disconnect()
        return {"ok": True, "message": "Disconnected."}

    async def send_action(self, action: str, payload: str | None = None, session_id: str = "") -> dict[str, Any]:
        client = Plugin._client
        if not session_id or session_id != client.session_id:
            raise ValueError("Connection changed. Refresh the chat before sending an action.")
        client.configure(Plugin._read_settings(self))
        return client.send_action(action, payload, session_id=session_id)

    async def start_chat(self, session_id: str, cwd: str, text: str) -> str:
        return Plugin._client.start_chat(session_id, cwd, text)

    async def select_thread(self, thread_id: str) -> dict[str, Any]:
        Plugin._client.configure(Plugin._read_settings(self))
        return Plugin._client.select_thread(thread_id)

    async def item_detail(self, session_id: str, thread_id: str, item_id: str) -> str:
        return Plugin._client.item_detail(session_id, thread_id, item_id)

    async def load_history(self, thread_id: str, cursor: str) -> dict[str, Any]:
        Plugin._client.configure(Plugin._read_settings(self))
        return Plugin._client.load_history(thread_id, cursor)

    def _settings_path(self) -> Path:
        settings_dir = os.environ.get("DECKY_PLUGIN_SETTINGS_DIR")
        if settings_dir:
            return Path(settings_dir) / "settings.json"

        return Path(decky_plugin.DECKY_PLUGIN_SETTINGS_DIR) / "settings.json"

    def _settings_store(self) -> SettingsStore:
        return SettingsStore(Plugin._settings_path(self))

    def _read_settings(self) -> dict[str, Any]:
        settings = Plugin._settings_store(self).read()
        return normalize_settings(settings)

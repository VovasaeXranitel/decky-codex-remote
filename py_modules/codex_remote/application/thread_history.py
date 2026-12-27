from collections.abc import Callable
from typing import Any

from py_modules.codex_remote.application.app_server_protocol import RpcError


class ThreadHistory:
    def __init__(self, rpc: Callable[..., Any]) -> None:
        self._rpc = rpc
        self._turns: dict[str, list[dict[str, Any]]] = {}
        self._cursors: dict[str, str | None] = {}
        self._expanded: set[str] = set()
        self._legacy = False

    def cursor(self, thread_id: str) -> str | None:
        return self._cursors.get(thread_id)

    def item(self, thread_id: str, item_id: str) -> dict[str, Any]:
        for turn in reversed(self._turns.get(thread_id, [])):
            for item in turn.get("items") or []:
                if item.get("id") == item_id:
                    return item
        raise ValueError("Item no longer available.")

    def read(self, thread_id: str) -> dict[str, Any]:
        data = self._rpc("thread/read", {"threadId": thread_id, "includeTurns": self._legacy}, timeout=5)
        thread = data.get("thread") or {}
        if self._legacy:
            self._turns[thread_id] = thread.get("turns") or []
            return thread
        try:
            self._page(thread_id)
        except RpcError as exc:
            if exc.code != -32601:
                raise
            self._legacy = True
            return self.read(thread_id)
        return {**thread, "turns": self._turns.get(thread_id, [])}

    def load_older(self, thread_id: str, cursor: str) -> None:
        if not cursor or cursor != self.cursor(thread_id):
            raise ValueError("History cursor is no longer current.")
        self._page(thread_id, cursor)
        self._expanded.add(thread_id)

    def _page(self, thread_id: str, cursor: str | None = None) -> None:
        params: dict[str, Any] = {"threadId": thread_id, "limit": 20, "sortDirection": "desc", "itemsView": "full"}
        if cursor:
            params["cursor"] = cursor
        page = self._rpc("thread/turns/list", params, timeout=5)
        turns = list(reversed(page.get("data") or []))
        existing = self._turns.get(thread_id, [])
        if cursor:
            merged = {t["id"]: t for t in turns}
            merged.update({t["id"]: t for t in existing})
        else:
            merged = {t["id"]: t for t in existing}
            merged.update({t["id"]: t for t in turns})
        self._turns[thread_id] = list(merged.values())
        if cursor or thread_id not in self._expanded:
            next_cursor = page.get("nextCursor")
            self._cursors[thread_id] = None if next_cursor == cursor else next_cursor

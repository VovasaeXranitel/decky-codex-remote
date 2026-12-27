from collections.abc import Mapping
from typing import Any

from .defaults import DEFAULT_SETTINGS


class AuthorizationRequired(RuntimeError):
    pass


class HostStreamLost(RuntimeError):
    pass


def normalize_settings(settings: Mapping[str, Any] | None) -> dict[str, Any]:
    raw = {**DEFAULT_SETTINGS, **dict(settings or {})}
    return {
        "relayEnvironmentId": str(raw.get("relayEnvironmentId") or "").strip(),
        "autoRefresh": bool(raw.get("autoRefresh", True)),
    }


def computer_selected(settings: Mapping[str, Any]) -> bool:
    return bool(normalize_settings(settings)["relayEnvironmentId"])

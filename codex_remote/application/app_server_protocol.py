from typing import Any


class RpcError(RuntimeError):
    def __init__(self, error: dict[str, Any]) -> None:
        self.code = error.get("code")
        self.data = error.get("data")
        super().__init__(str(error.get("message") or "App Server request failed"))


def approval_result(method: str, approved: bool, params: dict[str, Any]) -> dict[str, Any]:
    if method == "item/permissions/requestApproval":
        requested = params.get("permissions") or {}
        granted = {key: requested[key] for key in ("fileSystem", "network") if key in requested} if approved else {}
        return {"permissions": granted, "scope": "turn"}
    if method in {"execCommandApproval", "applyPatchApproval"}:
        return {"decision": "approved" if approved else "denied"}
    return {"decision": "accept" if approved else "decline"}

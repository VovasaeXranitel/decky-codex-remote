"""Only project explicitly selected options into a new turn, never into config."""
def catalog(response):
    return [{"model": row["model"], "name": row.get("displayName") or row["model"],
             "efforts": [entry["reasoningEffort"] for entry in row.get("supportedReasoningEfforts", [])
                         if isinstance(entry.get("reasoningEffort"), str)]}
            for row in response.get("data", []) if row.get("model") and not row.get("hidden")]


def turn_options(options, models):
    if not options:
        return {}
    if not isinstance(options, dict) or set(options) - {"model", "effort", "mode"}:
        raise ValueError("Invalid task options.")
    model = options.get("model")
    effort = options.get("effort")
    mode = options.get("mode")
    choice = next((row for row in models if row["model"] == model), None)
    if not choice or (effort and effort not in choice["efforts"]) or mode not in (None, "default", "plan"):
        raise ValueError("Refresh models on this PC.")
    if mode:
        return {"collaborationMode": {"mode": mode, "settings": {
            "model": model, "reasoning_effort": effort or None, "developer_instructions": None}}}
    return {"model": model, **({"effort": effort} if effort else {})}


def summary(turn):
    files, commands = {}, []
    for item in turn.get("items") or []:
        kind = item.get("type")
        if kind in {"commandExecution", "execCommand"}:
            command = str(item.get("command") or item.get("cmd") or "")
            commands.append({"id": item.get("id"), "command": command if len(command) <= 120 else "..." + command[-116:],
                             "exit": item.get("exitCode"), "status": item.get("status")})
        if kind != "fileChange" or item.get("status") not in (None, "completed"):
            continue
        for change in item.get("changes") or []:
            path = change.get("path")
            if not path:
                continue
            row = files.setdefault(path, {"path": path, "added": 0, "removed": 0, "ids": [], "known": True})
            if item.get("id") and item["id"] not in row["ids"]:
                row["ids"].append(item["id"])
            diff = (change.get("diff") or "").splitlines()
            how = change.get("kind") or {}
            how = how.get("type") if isinstance(how, dict) else how
            if not diff:
                row["known"] = False
            elif how in ("add", "delete") and not diff[0].startswith(("diff --git", "@@", "--- ")):
                row["added" if how == "add" else "removed"] += len(diff)
            else:
                in_hunk = False
                for line in diff:
                    if line.startswith("@@"):
                        in_hunk = True
                    elif line.startswith("+") and (in_hunk or not line.startswith("+++ ")):
                        row["added"] += 1
                    elif line.startswith("-") and (in_hunk or not line.startswith("--- ")):
                        row["removed"] += 1
    return {"id": turn.get("id"), "status": turn.get("status"), "files": list(files.values()),
            "commands": commands, "duration": turn.get("durationMs")}

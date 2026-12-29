import type { CodexState, TranscriptItem } from "./model";

export type Notice = "off" | "attention" | "all";

export function displayPath(path: string, cwd?: string) {
  const normalized = path.replace(/\\/g, "/");
  const root = cwd?.replace(/\\/g, "/").replace(/\/+$/, "");
  const relative = root && normalized.startsWith(root + "/") ? normalized.slice(root.length + 1) : normalized;
  const split = relative.lastIndexOf("/");
  return { name: relative.slice(split + 1), folder: relative.slice(0, split + 1) };
}

// Each file starts with the header emitted by TranscriptMapper.detail.
export function patchRows(text: string) {
  const lines = text.split(/\r?\n/);
  return lines.map((line, index) => {
    const header = /^(add|update|delete|change): (.+)$/.exec(line);
    if (header) return { kind: "file", value: header[2], action: header[1] };
    if (line.startsWith("@@") || line.startsWith("diff --git ")) return { kind:"hunk", value:line };
    const marker = line[0];
    if (line.startsWith("--- ") && lines[index+1]?.startsWith("+++ ") ||
        line.startsWith("+++ ") && lines[index-1]?.startsWith("--- ")) return {kind:"hunk", value:line};
    return { kind: marker==="+" ? "added" : marker==="-" ? "removed" : "context", value:line };
  });
}
export type Activity = { id: string; title: string; status: string; request?: string };

export function activity(state: Pick<CodexState,"threadId"|"status"|"threads"|"turnSummary"> & {
  pendingInput?:{id:string}; approvalRequest?:{id:string}
}): Activity[] {
  return state.threads.map(thread => {
    if (thread.id !== state.threadId)
      return { id: thread.id, title: thread.title, status: thread.status };
    return {
      id: thread.id, title: thread.title,
      status: state.pendingInput ? "question" : state.approvalRequest ? "approval" :
        state.status === "idle" && state.turnSummary?.status === "failed" ? "failed" : state.status,
      request: state.pendingInput?.id || state.approvalRequest?.id,
    };
  });
}

export function changed(before: Activity[], after: Activity[], mode: Notice) {
  if (mode === "off") return [];
  return after.filter(next => {
    const old = before.find(item => item.id === next.id);
    if (!old || old.status === "disconnected") return false;
    const needs = (a: Activity) => a.status === "approval" || a.status === "question";
    if (needs(next)) return !needs(old) || Boolean(old.request && next.request && old.request !== next.request);
    return mode === "all" && old.status === "working" && ["idle", "failed"].includes(next.status);
  });
}

export function suggestions(status: string, items: TranscriptItem[], failed: boolean) {
  if (status === "working") return ["Show progress.", "Do not publish anything.", "Stop after testing."];
  const turn = items.slice(items.map(item => item.kind).lastIndexOf("user") + 1);
  if (failed || turn.some(item => item.kind === "error" || item.status === "failed"))
    return ["Fix it and retry.", "Find the cause.", "Suggest another approach."];
  if (turn.some(item => item.kind === "plan"))
    return ["Continue as planned.", "Refine the plan.", "Suggest alternatives."];
  return ["Review the changes.", "Run the tests.", "What's left to do?"];
}

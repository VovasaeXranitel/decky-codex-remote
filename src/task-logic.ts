import type { CodexState } from "./model";

export type TaskTarget = {
  threadId: string;
  title: string;
  status: "approval" | "working" | "idle";
  label: "Needs you" | "Working" | "Done";
};

type TaskState = Pick<CodexState,
  "status" | "threadId" | "thread" | "threads" | "pendingInput" | "approvalText" | "approvalRequest"
>;

const priority = { approval: 3, working: 2, idle: 1 };
const labels = { approval: "Needs you", working: "Working", idle: "Done" } as const;

export const getTaskTarget = (
  state: TaskState,
  connected: boolean,
): TaskTarget | null => {
  if (!connected || state.status === "disconnected") return null;

  const selectedNeedsInput = state.pendingInput || state.approvalText || state.approvalRequest
    || state.threads.some((thread) => thread.id === state.threadId && thread.status === "approval");
  const selectedStatus = selectedNeedsInput
    ? "approval"
    : state.status;
  const candidates = [
    ...(state.threadId ? [{ id: state.threadId, title: state.thread, status: selectedStatus }] : []),
    ...state.threads.filter((thread) => thread.id && thread.id !== state.threadId),
  ];
  let target: TaskTarget | null = null;
  for (const candidate of candidates) {
    if (candidate.status === "disconnected") continue;
    if (!target || priority[candidate.status] > priority[target.status]) {
      target = {
        threadId: candidate.id,
        title: candidate.title || "Untitled chat",
        status: candidate.status,
        label: labels[candidate.status],
      };
    }
  }
  return target;
};

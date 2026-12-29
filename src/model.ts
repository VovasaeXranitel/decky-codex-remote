export type ModelChoice = { model: string; name: string; efforts: string[] };
export type Options = { model: string; effort?: string; mode?: "plan" | "default" };
export type TurnResult = {
  id: string; status: string; duration?: number;
  files: { path: string; added: number; removed: number; ids: string[]; known: boolean }[];
  commands: { id: string; command: string; exit?: number | null; status: string }[];
};
export type CodexState = {
  turnSummary?: { id: string; status: string; fileCount:number; commandCount:number };
  sessionId: string;
  workspaces?: string[];
  connection?: {
    phase: "ready" | "connecting" | "reconnecting" | "offline";
    reason?: "auth" | "host" | "network" | "unknown";
  };
  status: "disconnected" | "idle" | "working" | "approval";
  thread: string;
  threadId: string;
  threads: CodexThread[];
  task: string;
  approvalText?: string;
  command?: string;
  approvalRequest?: { id: string; method: string };
  pendingInput?: PendingInput;
  historyCursor?: string | null;
  transcript: TranscriptItem[];
  messages: string[];
};

export type InputQuestion = {
  id: string;
  header: string;
  question: string;
  isOther?: boolean;
  isSecret?: boolean;
  options?: { label: string; description: string }[] | null;
};

export type PendingInput = { id: string; questions: InputQuestion[]; async?: boolean };

export type TranscriptKind =
  | "assistant"
  | "approval"
  | "command"
  | "error"
  | "event"
  | "file"
  | "plan"
  | "reasoning"
  | "system"
  | "tool"
  | "user";

export type TranscriptItem = {
  id: string;
  kind: TranscriptKind;
  title: string;
  body: string;
  status?: string;
};

export type CodexThread = {
  cwd?: string;
  id: string;
  title: string;
  status: CodexState["status"];
  active: boolean;
  loaded: boolean;
  updatedAt?: number;
};

export type Settings = { relayEnvironmentId: string; autoRefresh: boolean };

export type ConnectionCheck = { ok: boolean; message: string };

export type RelayInfo = ConnectionCheck & {
  selectedPC?: string;
  loginKind?: "account" | "controller" | null;
  loginFailed?: boolean;
  loginSucceeded?: boolean;
  retryingAccess?: boolean;
  draftScope?: string;
  hasAccount: boolean;
  authorized: boolean;
  waitingForBrowser: boolean;
  authorizationUrl: string;
  keyStorage: string;
};
export type RelayComputer = { id: string; name: string; online: boolean };

export type DiagnosticCheck = {
  id: string;
  label: string;
  status: "ok" | "failed" | "warning" | "skipped";
  message: string;
};

export type DiagnosticResult = { ok: boolean; checks: DiagnosticCheck[] };

export const defaultState: CodexState = {
  sessionId: "",
  status: "disconnected",
  thread: "Codex",
  threadId: "",
  threads: [],
  task: "Not connected",
  transcript: [],
  messages: [],
};

export const defaultSettings: Settings = { relayEnvironmentId: "", autoRefresh: true };

export const statusLabel: Record<CodexState["status"], string> = {
  approval: "Needs approval",
  disconnected: "Offline",
  idle: "Idle",
  working: "Working",
};

export const transcriptLabel: Record<TranscriptKind, string> = {
  approval: "Approval",
  assistant: "Codex",
  command: "Command",
  error: "Error",
  event: "Event",
  file: "Files",
  plan: "Plan",
  reasoning: "Reasoning",
  system: "System",
  tool: "Tool",
  user: "You",
};

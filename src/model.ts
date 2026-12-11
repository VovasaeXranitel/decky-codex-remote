export type CodexState = {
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

export type PendingInput = { id: string; questions: InputQuestion[] };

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
  id: string;
  title: string;
  status: CodexState["status"];
  active: boolean;
  loaded: boolean;
  updatedAt?: number;
};

export type Settings = {
  host: string;
  port: string;
  serverUrl: string;
  token: string;
  autoRefresh: boolean;
  proxyEnabled: boolean;
  proxyHost: string;
  proxyPort: string;
};

export type ConnectionCheck = { ok: boolean; message: string };

export type DiscoveredDevice = {
  host: string;
  port: string;
  label: string;
};

export type ScanResult = ConnectionCheck & { devices: DiscoveredDevice[] };

export type AccountInfo = ConnectionCheck & {
  account?: { type: string; email?: string; planType?: string } | null;
  requiresOpenaiAuth?: boolean;
};

export type ChatGptLogin = ConnectionCheck & {
  type?: "chatgptDeviceCode";
  loginId?: string;
  verificationUrl?: string;
  userCode?: string;
};

export type DiagnosticCheck = {
  id: string;
  label: string;
  status: "ok" | "failed" | "warning" | "skipped";
  message: string;
};

export type DiagnosticResult = { ok: boolean; checks: DiagnosticCheck[] };

export const defaultState: CodexState = {
  status: "disconnected",
  thread: "Codex",
  threadId: "",
  threads: [],
  task: "Not connected",
  transcript: [],
  messages: [],
};

export const defaultSettings: Settings = {
  host: "",
  port: "43871",
  serverUrl: "",
  token: "",
  autoRefresh: true,
  proxyEnabled: false,
  proxyHost: "127.0.0.1",
  proxyPort: "12334",
};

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

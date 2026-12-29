import { callable } from "@decky/api";

import type {
  CodexState,
  Options, ModelChoice, TurnResult,
  ConnectionCheck,
  DiagnosticResult,
  Settings,
  RelayInfo,
  RelayComputer,
} from "./model";

export const getSettings = callable<[], Settings>("get_settings");
export const setSettings = callable<[Settings], Settings>("set_settings");
export const getState = callable<[boolean?, boolean?], CodexState>("get_state");
export const getActivity = callable<[], Pick<CodexState,"threadId"|"status"|"threads"|"turnSummary"> & {
  pendingInput?:{id:string}; approvalRequest?:{id:string}
}>("get_activity");
export const taskResult = callable<[string,string,string],TurnResult>("task_result");
export const listModels = callable<[string], ModelChoice[]>("list_models");
export const voice = callable<[string, string, string], string>("voice");
export const itemDetail = callable<[string, string, string, string?], string>("item_detail");
export const sendAction = callable<[string, string | undefined, string, Options?], CodexState>("send_action");
export const startChat = callable<[string, string, string, Options?], string>("start_chat");
export const selectThread = callable<[string], CodexState>("select_thread");
export const loadHistory = callable<[string, string], CodexState>("load_history");
export const connectServer = callable<[], ConnectionCheck>("connect");
export const disconnectServer = callable<[], ConnectionCheck>("disconnect");
export const getDiagnostics = callable<[], DiagnosticResult>("get_diagnostics");
export const getRelay = callable<[], RelayInfo>("get_relay");
export const choosePC = callable<[string, string], Settings>("choose_pc");
export const relayLogin = callable<[string], RelayInfo>("relay_login");
export const relayCallback = callable<[string], RelayInfo>("relay_callback");
export const relayCancel = callable<[], RelayInfo>("relay_cancel");
export const relayPair = callable<[string], RelayInfo>("relay_pair");
export const relayRevoke = callable<[], RelayInfo>("relay_revoke");
export const relayComputers = callable<[], { ok: boolean; computers: RelayComputer[]; message?: string }>("relay_computers");

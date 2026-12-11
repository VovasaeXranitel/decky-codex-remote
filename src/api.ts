import { callable } from "@decky/api";

import type {
  AccountInfo,
  ChatGptLogin,
  CodexState,
  ConnectionCheck,
  DiagnosticResult,
  ScanResult,
  Settings,
} from "./model";

export const getSettings = callable<[], Settings>("get_settings");
export const setSettings = callable<[Settings], Settings>("set_settings");
export const getState = callable<[], CodexState>("get_state");
export const sendAction = callable<[string, string?], CodexState>("send_action");
export const selectThread = callable<[string], CodexState>("select_thread");
export const loadHistory = callable<[string, string], CodexState>("load_history");
export const testConnection = callable<[], ConnectionCheck>("test_connection");
export const connectServer = callable<[], ConnectionCheck>("connect");
export const disconnectServer = callable<[], ConnectionCheck>("disconnect");
export const scanLan = callable<[], ScanResult>("scan_lan");
export const getAccount = callable<[], AccountInfo>("get_account");
export const startChatGptLogin = callable<[], ChatGptLogin>("start_chatgpt_login");
export const getDiagnostics = callable<[], DiagnosticResult>("get_diagnostics");

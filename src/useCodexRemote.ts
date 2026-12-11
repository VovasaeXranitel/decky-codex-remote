import { toaster } from "@decky/api";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  connectServer,
  disconnectServer,
  getAccount,
  getDiagnostics,
  getSettings,
  getState,
  loadHistory,
  scanLan,
  selectThread,
  sendAction,
  setSettings,
  startChatGptLogin,
  testConnection,
} from "./api";
import {
  defaultSettings,
  defaultState,
  type AccountInfo,
  type ChatGptLogin,
  type DiagnosticResult,
  type DiscoveredDevice,
  type Settings,
  type TranscriptKind,
} from "./model";
import { getInitialConnectionMode, type ConnectionMode } from "./session-logic";

const showResult = (message: string) => toaster.toast({ title: "Codex Remote", body: message });

export const useCodexRemote = () => {
  const [state, setState] = useState(defaultState);
  const [settings, setLocalSettings] = useState<Settings>(defaultSettings);
  const [reply, setReply] = useState("");
  const [chatQuery, setChatQuery] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [accountMessage, setAccountMessage] = useState("");
  const [accountInfo, setAccountInfo] = useState<AccountInfo | null>(null);
  const [login, setLogin] = useState<ChatGptLogin | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult | null>(null);
  const [connectionMode, setConnectionModeState] = useState<ConnectionMode>("lan");
  const [historyLoading, setHistoryLoading] = useState(false);

  const endpoint = useMemo(
    () => settings.serverUrl || (settings.host ? `ws://${settings.host}:${settings.port}` : "Not configured"),
    [settings.host, settings.port, settings.serverUrl],
  );
  const hasEndpoint = Boolean(settings.serverUrl.trim() || (settings.host.trim() && settings.port.trim()));
  const hasSecureToken = Boolean(settings.token.trim());
  const normalizedChatQuery = chatQuery.trim().toLowerCase();
  const visibleThreads = state.threads
    .filter((thread) => !normalizedChatQuery || thread.title.toLowerCase().includes(normalizedChatQuery));
  const transcript = state.transcript?.length
    ? state.transcript
    : state.messages.map((message, index) => ({
        id: `message-${index}`,
        kind: "event" as TranscriptKind,
        title: "Activity",
        body: message,
        status: "",
      }));

  const refreshState = useCallback(async () => {
    try {
      setState(await getState());
    } catch (error) {
      console.warn("[Codex Remote] Failed to refresh state", error);
      setActionMessage("Unable to refresh Codex state.");
    }
  }, []);

  useEffect(() => {
    const changed = (event: Event) => setLocalSettings((event as CustomEvent<Settings>).detail);
    window.addEventListener("codex-remote-settings", changed);
    return () => window.removeEventListener("codex-remote-settings", changed);
  }, []);

  useEffect(() => {
    getSettings()
      .then((nextSettings) => {
        const loadedSettings = { ...defaultSettings, ...nextSettings };
        setLocalSettings(loadedSettings);
        setConnectionModeState(getInitialConnectionMode(loadedSettings.serverUrl));
      })
      .catch((error) => {
        console.warn("[Codex Remote] Failed to load settings", error);
        setConnectionMessage("Unable to load settings.");
      });
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    if (!settings.autoRefresh) return;
    const timer = window.setInterval(refreshState, 2500);
    return () => window.clearInterval(timer);
  }, [refreshState, settings.autoRefresh]);

  const persistSettings = async (nextSettings: Settings) => {
    setLocalSettings(nextSettings);
    setDiagnostics(null);
    try {
      const saved = await setSettings(nextSettings);
      window.dispatchEvent(new CustomEvent("codex-remote-settings", { detail: saved }));
    } catch (error) {
      console.warn("[Codex Remote] Failed to save settings", error);
      setConnectionMessage("Failed to save settings.");
    }
  };

  const runConnectionTest = async () => {
    try {
      await setSettings(settings);
      const result = await testConnection();
      setConnectionMessage(result.message);
      showResult(result.message);
      await refreshState();
    } catch (error) {
      console.warn("[Codex Remote] Connection test failed", error);
      setConnectionMessage("Connection test failed.");
    }
  };

  const runDiagnostics = async () => {
    try {
      await setSettings(settings);
      const result = await getDiagnostics();
      setDiagnostics(result);
      const message = result.ok ? "Diagnostics passed." : "Diagnostics need attention.";
      setConnectionMessage(message);
      showResult(message);
    } catch (error) {
      console.warn("[Codex Remote] Diagnostics failed", error);
      setConnectionMessage("Diagnostics failed.");
    }
  };

  const setConnectionMode = async (mode: ConnectionMode) => {
    setConnectionModeState(mode);
    if (mode === "lan" && settings.serverUrl) {
      await persistSettings({ ...settings, serverUrl: "" });
    }
  };

  const runConnect = async () => {
    try {
      await setSettings(settings);
      const result = await connectServer();
      setConnectionMessage(result.message);
      showResult(result.message);
      await refreshState();
    } catch (error) {
      console.warn("[Codex Remote] Connect failed", error);
      setConnectionMessage("Connect failed.");
    }
  };

  const runDisconnect = async () => {
    try {
      const result = await disconnectServer();
      setConnectionMessage(result.message);
      showResult(result.message);
      await refreshState();
    } catch (error) {
      console.warn("[Codex Remote] Disconnect failed", error);
      setConnectionMessage("Disconnect failed.");
    }
  };

  const runScanLan = async () => {
    try {
      await setSettings(settings);
      setConnectionMessage("Scanning LAN...");
      const result = await scanLan();
      setDevices(result.devices || []);
      setConnectionMessage(result.message);
      showResult(result.message);
    } catch (error) {
      console.warn("[Codex Remote] LAN scan failed", error);
      setConnectionMessage("LAN scan failed.");
    }
  };

  const selectDevice = async (device: DiscoveredDevice) => {
    await persistSettings({ ...settings, host: device.host, port: device.port });
    setConnectionMessage(`Selected ${device.label}`);
  };

  const runGetAccount = async () => {
    try {
      await setSettings(settings);
      const result = await getAccount();
      setAccountInfo(result);
      setAccountMessage(result.message);
      showResult(result.message);
      await refreshState();
    } catch (error) {
      console.warn("[Codex Remote] Account check failed", error);
      setAccountMessage("Account check failed.");
    }
  };

  const runChatGptLogin = async () => {
    try {
      await setSettings(settings);
      const result = await startChatGptLogin();
      setLogin(result);
      if (result.ok) setAccountInfo(null);
      setAccountMessage(result.message);
      showResult(result.message);
    } catch (error) {
      console.warn("[Codex Remote] ChatGPT login failed", error);
      setAccountMessage("ChatGPT login failed.");
    }
  };

  const runAction = async (action: string, payload?: string) => {
    try {
      setState(await sendAction(action, payload));
      setActionMessage("");
      if (action === "reply") setReply("");
    } catch (error) {
      console.warn("[Codex Remote] Action failed", error);
      setActionMessage("Action failed. Check the connection.");
    }
  };

  const runSelectThread = async (threadId: string) => {
    try {
      setState(await selectThread(threadId));
      setActionMessage("");
    } catch (error) {
      console.warn("[Codex Remote] Select chat failed", error);
      setActionMessage("Chat switch failed.");
    }
  };

  const runLoadHistory = async () => {
    if (!state.historyCursor || historyLoading) return;
    setHistoryLoading(true);
    try {
      setState(await loadHistory(state.threadId, state.historyCursor));
      setActionMessage("");
    } catch (error) {
      console.warn("[Codex Remote] History load failed", error);
      setActionMessage("Unable to load earlier messages.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return {
    accountInfo, accountMessage, actionMessage, chatQuery, connectionMessage, connectionMode,
    devices, diagnostics, endpoint, hasEndpoint, hasSecureToken, login, reply, settings, state,
    transcript, visibleThreads, persistSettings, refreshState, runAction, runChatGptLogin,
    runConnect, runConnectionTest, runDiagnostics, runDisconnect, runGetAccount, runScanLan,
    runSelectThread, runLoadHistory, historyLoading, selectDevice, setChatQuery, setConnectionMode, setReply,
  };
};

export type CodexRemoteController = ReturnType<typeof useCodexRemote>;

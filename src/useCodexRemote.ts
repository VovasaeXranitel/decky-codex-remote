import { toaster } from "@decky/api";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  connectServer,
  disconnectServer,
  getDiagnostics,
  getSettings,
  getState,
  loadHistory,
  selectThread,
  sendAction,
  setSettings,
  getRelay, relayLogin, relayCallback, relayCancel, relayPair, relayRevoke, relayComputers,
} from "./api";
import {
  defaultSettings,
  defaultState,
  type DiagnosticResult,
  type Settings,
  type TranscriptKind,
  type RelayInfo, type RelayComputer,
} from "./model";

const showResult = (message: string) => toaster.toast({ title: "Codex Remote", body: message });

export const useCodexRemote = () => {
  const [state, setState] = useState(defaultState);
  const [settings, setLocalSettings] = useState<Settings>(defaultSettings);
  const [reply, setReply] = useState("");
  const [chatQuery, setChatQuery] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [relay, setRelay] = useState<RelayInfo | null>(null);
  const [computers, setComputers] = useState<RelayComputer[]>([]);

  const viewGeneration = useRef(0);
  const selectedComputer = useRef("");
  const resetView = useCallback(() => {
    viewGeneration.current += 1;
    setState(defaultState);
    setReply("");
    setActionMessage("");
    setDiagnostics(null);
  }, []);
  const applySettings = useCallback((next: Settings) => {
    if (selectedComputer.current !== next.relayEnvironmentId) {
      selectedComputer.current = next.relayEnvironmentId;
      resetView();
    }
    setLocalSettings(next);
  }, [resetView]);

  const hasComputer = Boolean(settings.relayEnvironmentId);
  const isAuthorized = Boolean(relay?.authorized);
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
      const generation = viewGeneration.current;
      const next = await getState();
      if (generation === viewGeneration.current) setState(next);
    } catch (error) {
      console.warn("[Codex Remote] Failed to refresh state", error);
      setActionMessage("Unable to refresh Codex state.");
    }
  }, []);

  useEffect(() => {
    const changed = (event: Event) => {
      const next = (event as CustomEvent<Settings>).detail;
      applySettings(next);
    };
    window.addEventListener("codex-remote-settings", changed);
    return () => window.removeEventListener("codex-remote-settings", changed);
  }, [applySettings]);

  useEffect(() => {
    const reset = () => { resetView(); setComputers([]); };
    window.addEventListener("codex-remote-session-reset", reset);
    return () => window.removeEventListener("codex-remote-session-reset", reset);
  }, [resetView]);

  useEffect(() => {
    getSettings()
      .then((nextSettings) => {
        const loadedSettings = { ...defaultSettings, ...nextSettings };
        applySettings(loadedSettings);
      })
      .catch((error) => {
        console.warn("[Codex Remote] Failed to load settings", error);
        setConnectionMessage("Unable to load settings.");
      });
    refreshState();
  }, [refreshState, applySettings]);

  useEffect(() => {
    let active = true;
    const refresh = () => getRelay().then((info) => { if (active) setRelay(info); }).catch(() => {
      if (active) setConnectionMessage("Unable to read relay account state.");
    });
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!settings.autoRefresh) return;
    const timer = window.setInterval(refreshState, 2500);
    return () => window.clearInterval(timer);
  }, [refreshState, settings.autoRefresh]);

  const persistSettings = async (nextSettings: Settings) => {
    applySettings(nextSettings);
    setDiagnostics(null);
    try {
      const saved = await setSettings(nextSettings);
      window.dispatchEvent(new CustomEvent("codex-remote-settings", { detail: saved }));
    } catch (error) {
      console.warn("[Codex Remote] Failed to save settings", error);
      setConnectionMessage("Failed to save settings.");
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

  const runRelay = async (operation: () => Promise<RelayInfo>) => {
    try {
      const result = await operation();
      setRelay(result);
      if (!result.ok) setConnectionMessage(result.message);
    }
    catch { setConnectionMessage("Relay request failed. Check your connection."); }
  };
  const refreshComputers = async () => {
    try {
      const result = await relayComputers();
      setComputers(result.computers);
      if (!result.ok) setConnectionMessage(result.message || "Unable to list paired computers.");
    } catch { setConnectionMessage("Unable to list paired computers."); }
  };
  const runRelayPair = async (code: string) => {
    await runRelay(() => relayPair(code));
    await refreshComputers();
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

  const runAction = async (action: string, payload?: string) => {
    try {
      const generation = viewGeneration.current;
      const next = await sendAction(action, payload, state.sessionId);
      if (generation !== viewGeneration.current) return;
      setState(next);
      setActionMessage("");
      if (action === "reply") setReply("");
    } catch (error) {
      console.warn("[Codex Remote] Action failed", error);
      setActionMessage("Action failed. Check the connection.");
    }
  };

  const runSelectThread = async (threadId: string) => {
    try {
      const generation = viewGeneration.current;
      const next = await selectThread(threadId);
      if (generation !== viewGeneration.current) return;
      setState(next);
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
      const generation = viewGeneration.current;
      const next = await loadHistory(state.threadId, state.historyCursor);
      if (generation !== viewGeneration.current) return;
      setState(next);
      setActionMessage("");
    } catch (error) {
      console.warn("[Codex Remote] History load failed", error);
      setActionMessage("Unable to load earlier messages.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return {
    actionMessage, chatQuery, connectionMessage, diagnostics, hasComputer, isAuthorized,
    reply, settings, state, transcript, visibleThreads, persistSettings, refreshState, runAction,
    runConnect, runDiagnostics, runDisconnect, runSelectThread, runLoadHistory,
    historyLoading, setChatQuery, setReply,
    relay, computers, refreshComputers, runRelayPair,
    runRelayLogin: async (kind: string) => {
      if (kind === "account") window.dispatchEvent(new Event("codex-remote-session-reset"));
      await runRelay(() => relayLogin(kind));
      try {
        const saved = await getSettings();
        window.dispatchEvent(new CustomEvent("codex-remote-settings", { detail: saved }));
        await refreshState();
      } catch {
        setConnectionMessage("Unable to refresh settings after login.");
      }
    },
    runRelayCallback: (url: string) => runRelay(() => relayCallback(url)),
    runRelayCancel: () => runRelay(relayCancel),
    runRelayRevoke: async () => {
      window.dispatchEvent(new Event("codex-remote-session-reset"));
      await runRelay(relayRevoke);
      await refreshState();
    },
  };
};

export type CodexRemoteController = ReturnType<typeof useCodexRemote>;

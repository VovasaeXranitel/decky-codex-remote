import { useCallback, useEffect, useRef, useState } from "react";
import { useChatDraft } from "./useChatDraft";

import {
  connectServer, choosePC,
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

export const useCodexRemote = () => {
  const [state, setState] = useState(defaultState);
  const [settings, setLocalSettings] = useState<Settings>(defaultSettings);
  const [chatQuery, setChatQuery] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const actionInFlight = useRef(false);
  const [relay, setRelay] = useState<RelayInfo | null>(null);
  const [computers, setComputers] = useState<RelayComputer[]>([]);
  const [settingsReady, setSettingsReady] = useState(false);
  const relayGeneration = useRef(0);
  const draft = useChatDraft(relay?.authorized ? relay.draftScope ?? "" : "", settings.relayEnvironmentId, state.threadId);
  const { reply, setReply } = draft;

  const viewGeneration = useRef(0);
  const selectionPending = useRef<number | null>(null);
  const selectedComputer = useRef("");
  const resetView = useCallback(() => {
    viewGeneration.current += 1;
    selectionPending.current = null;
    setState(defaultState);
    setActionMessage("");
    setDiagnostics(null);
    setHistoryLoading(false);
  }, []);
  const applySettings = useCallback((next: Settings) => {
    if (selectedComputer.current !== next.relayEnvironmentId) {
      selectedComputer.current = next.relayEnvironmentId;
      resetView();
    }
    setLocalSettings(next);
    setSettingsReady(true);
  }, [resetView]);

  const hasComputer = Boolean(settings.relayEnvironmentId);
  const isAuthorized = Boolean(relay?.authorized);
  const normalizedChatQuery = chatQuery.trim().toLowerCase();
  const visibleThreads = state.threads
    .filter((thread) => !normalizedChatQuery || thread.title.toLowerCase().includes(normalizedChatQuery));
  const transcript = state.transcript?.length
    ? state.transcript.filter(item => !(item.kind === "event" && ["Turn started", "Turn completed"].includes(item.title))
      && !(item.kind === "reasoning" && !item.body.trim()))
    : state.messages.map((message, index) => ({
        id: `message-${index}`,
        kind: "event" as TranscriptKind,
        title: "Activity",
        body: message,
        status: "",
      }));

  const refreshState = useCallback(async () => {
    if (selectionPending.current !== null) return;
    const generation = viewGeneration.current;
    try {
      const next = await getState();
      if (generation === viewGeneration.current) setState(next);
    } catch (error) {
      if (generation !== viewGeneration.current) return;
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
    const refresh = () => {
      const generation = viewGeneration.current;
      const request = relayGeneration.current;
      return getRelay().then((info) => {
        if (!active || request !== relayGeneration.current || generation !== viewGeneration.current) return;
        if (info.selectedPC !== undefined && info.selectedPC !== selectedComputer.current) {
          setLocalSettings(prev => ({ ...prev, relayEnvironmentId: info.selectedPC! }));
          selectedComputer.current = info.selectedPC;
          resetView();
        }
        setSettingsReady(true);
        setRelay(info);
      }).catch(() => {
        if (active && generation === viewGeneration.current) setConnectionMessage("Unable to read relay account state.");
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [resetView]);

  useEffect(() => {
    if (!settings.autoRefresh && !(hasComputer && isAuthorized && !state.threadId)) return;
    const timer = window.setInterval(refreshState, 2500);
    return () => window.clearInterval(timer);
  }, [refreshState, settings.autoRefresh, hasComputer, isAuthorized, !!state.threadId]);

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
    } catch (error) {
      console.warn("[Codex Remote] Diagnostics failed", error);
      setConnectionMessage("Diagnostics failed.");
    }
  };

  const runRelay = async (operation: () => Promise<RelayInfo>) => {
    ++relayGeneration.current;
    setConnectionMessage("");
    try {
      const result = await operation();
      ++relayGeneration.current;
      setRelay(result);
      if (!result.ok) setConnectionMessage(result.message);
      return result;
    }
    catch { setConnectionMessage("Relay request failed. Check your connection."); }
  };
  const refreshComputers = async () => {
    const generation = viewGeneration.current;
    try {
      const result = await relayComputers();
      if (generation !== viewGeneration.current) return false;
      setComputers(result.computers);
      if (!result.ok) setConnectionMessage(result.message || "Unable to list paired computers.");
      return result.ok;
    } catch { setConnectionMessage("Unable to list paired computers."); return false; }
  };
  const runRelayPair = async (code: string) => {
    const result = await runRelay(() => relayPair(code));
    if (!result?.ok) return false;
    return refreshComputers();
  };
  const selectPC = async (id: string) => {
    if (!relay?.authorized || !relay.draftScope) return false;
    const saved = await choosePC(id, relay.draftScope);
    window.dispatchEvent(new CustomEvent("codex-remote-settings", { detail: saved }));
    await refreshState();
    return true;
  };

  const runConnect = async () => {
    try {
      await setSettings(settings);
      const result = await connectServer();
      setConnectionMessage(result.message);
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
      await refreshState();
    } catch (error) {
      console.warn("[Codex Remote] Disconnect failed", error);
      setConnectionMessage("Disconnect failed.");
    }
  };

  const runAction = async (action: string, payload?: string) => {
    if (selectionPending.current !== null || actionInFlight.current || state.status === "disconnected") return;
    actionInFlight.current = true;
    setActionPending(true);
    const generation = viewGeneration.current;
    const submittedDraft = draft.submission;
    try {
      const next = await sendAction(action, payload, state.sessionId);
      if (action === "reply") draft.clearSubmitted(submittedDraft.key, submittedDraft.revision);
      if (generation !== viewGeneration.current) return;
      setState(next);
      setActionMessage("");
    } catch (error) {
      if (generation !== viewGeneration.current) return;
      console.warn("[Codex Remote] Action failed", error);
      setActionMessage("Action not confirmed. Check the chat before sending again.");
    } finally {
      actionInFlight.current = false;
      setActionPending(false);
    }
  };

  const runSelectThread = async (threadId: string) => {
    const generation = ++viewGeneration.current;
    selectionPending.current = generation;
    setState((previous) => ({ ...defaultState, threads: previous.threads }));
    setActionMessage("");
    setHistoryLoading(false);
    try {
      const next = await selectThread(threadId);
      if (generation !== viewGeneration.current) return false;
      if (next.threadId !== threadId) {
        setActionMessage("Chat could not be opened. Check the connection.");
        return false;
      }
      setState(next);
      return true;
    } catch (error) {
      if (generation !== viewGeneration.current) return false;
      console.warn("[Codex Remote] Select chat failed", error);
      setActionMessage("Chat switch failed.");
      return false;
    } finally {
      if (selectionPending.current === generation) selectionPending.current = null;
    }
  };

  const runLoadHistory = async () => {
    if (!state.historyCursor || historyLoading) return;
    const generation = viewGeneration.current;
    setHistoryLoading(true);
    try {
      const next = await loadHistory(state.threadId, state.historyCursor);
      if (generation !== viewGeneration.current) return;
      setState(next);
      setActionMessage("");
    } catch (error) {
      if (generation !== viewGeneration.current) return;
      console.warn("[Codex Remote] History load failed", error);
      setActionMessage("Unable to load earlier messages.");
    } finally {
      if (generation === viewGeneration.current) setHistoryLoading(false);
    }
  };

  return {
    actionMessage, actionPending, chatQuery, connectionMessage, diagnostics, hasComputer, isAuthorized,
    reply, draftReady: draft.draftReady, draftWarning: draft.draftWarning,
    chatScope: isAuthorized ? relay?.draftScope ?? "" : "",
    settings, state, transcript, visibleThreads, persistSettings, refreshState, runAction,
    runConnect, runDiagnostics, runDisconnect, runSelectThread, runLoadHistory,
    historyLoading, setChatQuery, setReply,
    relay, computers, refreshComputers, runRelayPair, selectPC, settingsReady,
    runRelayLogin: async (kind: string) => {
      if (kind === "account") window.dispatchEvent(new Event("codex-remote-session-reset"));
      const result = await runRelay(() => relayLogin(kind));
      try {
        const saved = await getSettings();
        window.dispatchEvent(new CustomEvent("codex-remote-settings", { detail: saved }));
        await refreshState();
      } catch {
        setConnectionMessage("Unable to refresh settings after login.");
      }
      return result;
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

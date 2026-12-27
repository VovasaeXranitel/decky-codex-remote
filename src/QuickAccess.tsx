import { t } from "./i18n";
import { Focusable, GamepadButton, Navigation, PanelSection, PanelSectionRow, TextField } from "@decky/ui";
import { type FC, useEffect, useRef, useState } from "react";
import {
  FaChevronDown,
  FaChevronRight,
  FaFolder, FaSearch, FaEllipsisH, FaCompress, FaColumns, FaTimes,
  FaDesktop,
  FaBolt,
  FaPlus,
  FaArrowLeft,
  FaExpand,
  FaCog,
  FaArrowUp,
  FaStop,
  FaThumbtack,
  FaRedoAlt,
} from "react-icons/fa";

import { CodexButton, StatusDot, TranscriptScroller } from "./components";
import { RequestInput } from "./RequestInput";
import { ConnectPanel } from "./ConnectPanel";
import { startChat } from "./api";
import { appendQuickReply } from "./draft-logic";
import { useTextSize } from "./SettingsRoute";
import { projectLabel, markKey, readMark, unread } from "./chat-logic";
import { CHAT_ROUTE, SETTINGS_ROUTE } from "./routes";
import { canSendMessage } from "./session-logic";
import { getTaskTarget } from "./task-logic";
import { useCodexRemote } from "./useCodexRemote";

type QamView = "chat" | "chats" | "new" | "menu" | "stop";

const NewChat: FC<{ paths: string[]; session: string; back: () => void; open: (id: string) => void }> =
  ({ paths, session, back, open }) => {
    const [cwd, choose] = useState(paths[0] ?? "");
    const [text, edit] = useState("");
    const [error, fail] = useState("");
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const mounted = useRef(true);
    useEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; };
    }, []);
    const start = async () => {
      if (pending.current || !text.trim() || !paths.includes(cwd)) return;
      pending.current = true;
      setBusy(true);
      fail("");
      try {
        const id = await startChat(session, cwd, text);
        if (mounted.current) open(id);
      } catch {
        fail(t("Start not confirmed. Check Chats before retrying."));
        pending.current = false;
        setBusy(false);
      }
    };
    return <div className="codexChats codexNew">
      <CodexButton disabled={busy} title={t("Back to chats")} onClick={back}><FaArrowLeft /> {t("New chat")}</CodexButton>
      {cwd ? <>
        <CodexButton disabled={busy} className="codexPath" title={t("Change folder")} onClick={() => choose("")}><FaFolder /> {projectLabel(cwd, paths)} <FaChevronDown /></CodexButton>
        <TextField placeholder={t("Message Codex")} disabled={busy} value={text} onChange={e => edit(e.target.value)} />
        <CodexButton variant="primary" disabled={busy || !text.trim() || !paths.includes(cwd)} onClick={start}>
          {busy ? t("Starting...") : t("Start chat")}
        </CodexButton>
        {["Check changes before release", "Run the tests and show any errors"].map(label =>
          <CodexButton key={label} disabled={busy || !!text} variant="quiet" onClick={() => edit(t(label))}>{t(label)}</CodexButton>)}
      </> : <>
        <div className="codexSectionTitle">{t("Recent folders")}</div>
        {!paths.length && <span>{t("No recent folders. Open a project on your PC.")}</span>}
        {paths.map(path => <CodexButton className="codexPath" key={path} title={path} onClick={() => choose(path)}>{projectLabel(path, paths)}</CodexButton>)}
      </>}
      {error && <div className="codexInlineError">{error}</div>}
    </div>;
  };

export const QuickAccess: FC<{ full?: boolean }> = ({ full = false }) => {
  const controller = useCodexRemote();
  const [view, setView] = useState<QamView>("chat");
  const [sidebar, setSidebar] = useState(true);
  const [search, setSearch] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const { large } = useTextSize();
  const [choosingPC, setChoosingPC] = useState(false);
  const chatHeaderRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectingRef = useRef(false);
  const focusGeneration = useRef(0);
  const [selectionError, setSelectionError] = useState("");
  const [quickThread, setQuickThread] = useState<string | null>(null);
  const stopSession = useRef("");
  const {
    actionMessage,
    actionPending,
    draftReady,
    draftWarning,
    chatQuery,
    hasComputer,
    isAuthorized,
    reply,
    setChatQuery,
    setReply,
    state,
    transcript,
    visibleThreads,
    runAction,
    runSelectThread,
    runLoadHistory,
    historyLoading,
  } = controller;
  const taskTarget = getTaskTarget(state, hasComputer && isAuthorized);
  const [, refreshMarks] = useState(0);
  const keyFor = (id: string) => markKey(controller.chatScope, controller.settings.relayEnvironmentId, id);
  const activeKey = keyFor(state.threadId);
  const updated = state.threads.find(t => t.id === state.threadId)?.updatedAt;
  const lastItem = transcript[transcript.length - 1]?.id;
  const chats = (full || view === "chats" ? visibleThreads : []).map(thread => ({ thread, mark: readMark(keyFor(thread.id)) }))
    .sort((a, b) => Number(!!b.mark.pinned) - Number(!!a.mark.pinned));
  const groups = new Map<string, typeof chats>();
  for (const chat of chats) {
    const key = chat.mark.pinned ? "pinned" : chat.thread.cwd || "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(chat);
  }
  const projects = [...groups.keys()].filter(key => key && key !== "pinned");
  const pcName = controller.computers.find(pc => pc.id === controller.settings.relayEnvironmentId)?.name;
  useEffect(() => {
    if (hasComputer && isAuthorized && (full || view === "chats") && !pcName) void controller.refreshComputers();
  }, [hasComputer, isAuthorized, full, controller.settings.relayEnvironmentId, view]);
  useEffect(() => {
    setQuickThread(null);
    setView("chat");
    setChatQuery("");
    setSearch(false);
    setCollapsed([]);
  }, [controller.settings.relayEnvironmentId, controller.chatScope]);
  useEffect(() => {
    if (view === "stop" && (state.status !== "working" || stopSession.current !== state.sessionId)) setView("chat");
  }, [view, state.status, state.sessionId]);
  const togglePin = (id: string) => {
    const key = keyFor(id);
    if (!key) return;
    const mark = readMark(key);
    try {
      window.localStorage.setItem(key, JSON.stringify({ ...mark, pinned: !mark.pinned }));
      setSelectionError("");
      refreshMarks(n => n + 1);
    } catch { setSelectionError(t("Could not save pin.")); }
  };
  useEffect(() => {
    if (!activeKey || !lastItem || !updated || view !== "chat" || state.status === "disconnected") return;
    const el = rootRef.current?.querySelector(".codexTranscriptScroller");
    if (!el) return;
    // Decky renders Quick Access into a different window from SharedJS.
    const panel = el.ownerDocument;
    const markRead = () => {
      if (!panel.hasFocus() || !el.clientHeight || el.scrollHeight - el.clientHeight - el.scrollTop > 12) return;
      const mark = readMark(activeKey);
      if (mark.seen === updated && mark.lastItem === lastItem) return;
      try { window.localStorage.setItem(activeKey, JSON.stringify({ ...mark, seen: updated, lastItem })); }
      catch { /* Reading does not require persistent storage. */ }
    };
    markRead();
    el.addEventListener("scroll", markRead);
    panel.defaultView?.addEventListener("focus", markRead);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(markRead);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", markRead);
      panel.defaultView?.removeEventListener("focus", markRead);
      observer?.disconnect();
    };
  }, [activeKey, lastItem, updated, view, state.status]);
  const allowPhrases = draftReady && state.status !== "disconnected" && !actionPending && !state.pendingInput && !state.approvalText;
  const phrasesOpen = allowPhrases && quickThread === state.threadId;
  useEffect(() => {
    if (!phrasesOpen) {
      setQuickThread(null);
      return;
    }
    // Wait for Steam to register the newly mounted navigation nodes.
    const timer = window.setTimeout(() => {
      rootRef.current?.querySelector<HTMLElement>(".codexPhrases .codexButton")?.focus();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [phrasesOpen]);
  const closePhrases = () => {
    setQuickThread(null);
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLInputElement>(".codexComposer input")?.focus());
  };
  const canSend = !actionPending && canSendMessage({
    hasComputer,
    isAuthorized,
    reply,
    status: state.status,
    threadId: state.threadId,
  });

  const focusResponse = () => {
    const root = rootRef.current;
    const control = "input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex='0']:not([aria-disabled='true'])";
    const response = root?.querySelector(".codexQuestions") ?? root?.querySelector(".codexApprovalActions");
    (response?.querySelector<HTMLElement>(control)
      ?? root?.querySelector<HTMLElement>(".codexComposer input"))?.focus();
  };

  const showChat = (targetThreadId?: string) => {
    const generation = ++focusGeneration.current;
    setView("chat");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (generation !== focusGeneration.current) return;
        if (!targetThreadId) {
          chatHeaderRef.current?.focus();
          return;
        }
        const root = rootRef.current;
        if (root?.dataset.threadId !== targetThreadId) return;
        const response = root.querySelector(".codexQuestions, .codexApprovalActions");
        if (response) focusResponse();
        else root.querySelector<HTMLElement>(".codexTranscriptScroller")?.focus();
      });
    });
  };

  const showChats = () => {
    setQuickThread(null);
    ++focusGeneration.current;
    setSidebar(true);
    setSearch(false);
    setChatQuery("");
    setCollapsed([]);
    setView(full ? "chat" : "chats");
    if (full) window.requestAnimationFrame(focusSidebar);
  };

  const focusSidebar = () => {
    const side = rootRef.current?.querySelector(".codexSidebar");
    (side?.querySelector<HTMLElement>(".codexChatItem-active") ??
      side?.querySelector<HTMLElement>(".codexChatItem, .codexGroup, .codexButton"))?.focus();
  };

  const selectChat = async (threadId: string, focusTask = false) => {
    if (selectingRef.current) return;
    selectingRef.current = true;
    setSelectionError("");
    const generation = ++focusGeneration.current;
    try {
      const selected = await runSelectThread(threadId);
      if (selected === true && generation === focusGeneration.current) {
        setChatQuery("");
        setSearch(false);
        showChat(focusTask ? threadId : undefined);
      }
    } catch {
      setSelectionError(t("Could not open chat. Try again."));
    } finally {
      selectingRef.current = false;
    }
  };

  const openSettings = () => {
    ++focusGeneration.current;
    Navigation.Navigate(SETTINGS_ROUTE);
    Navigation.CloseSideMenus();
  };

  const setup = choosingPC || !controller.settingsReady || !controller.relay ||
    controller.relay.waitingForBrowser || !hasComputer || !isAuthorized;
  const connecting = !state.threadId && state.status === "disconnected";
  if (setup || connecting) {
    const panel = <div className="codexSetup">
      {setup ? <ConnectPanel compact={!full} c={controller} onSelect={() => {
        setChatQuery("");
        setChoosingPC(false);
        showChat();
      }} /> : <div className="codexConnect">
        <strong>{t("Connecting...")}</strong>
        {state.connection?.reason && <span>{t(state.connection.reason === "host" ? "Check Codex on PC" :
          state.connection.reason === "auth" ? "Check authorization" : "Check network")}</span>}
        <CodexButton onClick={controller.runConnect}>{t("Reconnect")}</CodexButton>
        <CodexButton variant="quiet" onClick={() => setChoosingPC(true)}>{t("Choose a PC")}</CodexButton>
      </div>}
      {choosingPC && hasComputer && isAuthorized && <CodexButton variant="quiet" onClick={() => setChoosingPC(false)}>{t("Back")}</CodexButton>}
      <CodexButton className="codexIconButton" variant="quiet" title={t("Settings")} onClick={openSettings}><FaCog /></CodexButton>
    </div>;
    return full ? panel : <PanelSection><PanelSectionRow>{panel}</PanelSectionRow></PanelSection>;
  }
  const navigation = (
    <div className="codexChats">
      <Focusable className="codexChatsTop" flow-children="horizontal">
        {full ? <strong>Codex</strong> : <CodexButton title={t("Chat")} variant="quiet" onClick={() => showChat()}><FaArrowLeft /> {t("Chats")}</CodexButton>}
        <CodexButton className="codexIconButton" title={t("Find chat")} variant="quiet" onClick={() => {
          setSearch(!search); setChatQuery("");
          if (!search) window.setTimeout(() => rootRef.current?.querySelector<HTMLInputElement>(".codexChatSearch input")?.focus(), 100);
        }}>{search ? <FaTimes /> : <FaSearch />}</CodexButton>
        <CodexButton title={t("New chat")} className="codexIconButton" variant="quiet" onClick={() => setView("new")}><FaPlus /></CodexButton>
      </Focusable>
      {search && <div className="codexChatSearch"><TextField placeholder={t("Find chat")} value={chatQuery} onChange={event => setChatQuery(event.target.value)} /></div>}
      <div className="codexChatList">
        {[...groups].map(([key, rows]) => <div key={key}>
          <CodexButton className="codexGroup" variant="quiet" title={key || t("Other chats")}
            onClick={() => setCollapsed(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key])}>
            {key === "pinned" ? <FaThumbtack /> : <FaFolder />}
            <span className="codexChatTitle">{key === "pinned" ? t("Pinned") : key ? projectLabel(key, projects) : t("Other chats")}</span>
            {collapsed.includes(key) && !chatQuery ? <FaChevronRight /> : <FaChevronDown />}
          </CodexButton>
          {(!collapsed.includes(key) || !!chatQuery) && rows.map(({thread, mark}) => (
            <Focusable flow-children="horizontal" className="codexChatRow" key={thread.id}>
              <CodexButton title={thread.title} className={thread.active ? "codexChatItem codexChatItem-active" : "codexChatItem"} onClick={() => void selectChat(thread.id)}>
                <span className="codexChatTitle">{thread.title || t("Untitled chat")}</span>
                {["working","approval"].includes(thread.status) && <StatusDot status={thread.status} />}
              {!thread.active && thread.status === "idle" && unread(mark, thread.updatedAt) && <span className="codexUnread" aria-label={t("Unread")} />}
              </CodexButton>
              {(thread.active || search) && <CodexButton className="codexIconButton" variant="quiet"
                title={mark.pinned ? t("Unpin chat") : t("Pin chat")} disabled={!keyFor(thread.id)} onClick={() => togglePin(thread.id)}>
                <FaThumbtack style={{ opacity: mark.pinned ? 1 : .55 }} />
              </CodexButton>}
            </Focusable>
          ))}
        </div>)}
        {!visibleThreads.length && <div className="codexMuted">{t("No matching chats.")}</div>}
      </div>
      <Focusable className="codexHost" flow-children="horizontal">
        <CodexButton title={t("Choose a PC")} variant="quiet" onClick={() => setChoosingPC(true)}><FaDesktop /><span className="codexChatTitle">{pcName || t("Choose a PC")}</span></CodexButton>
        <CodexButton className="codexIconButton" title={t("Settings")} variant="quiet" onClick={openSettings}><FaCog /></CodexButton>
      </Focusable>
    </div>
  );
  const content = (
        <div ref={rootRef} data-thread-id={state.threadId} className={`codexQam${large ? " codexLarge" : ""}${state.pendingInput || state.approvalText ? " codexQam-awaiting" : ""}`}>
          {full && sidebar && <Focusable className="codexSidebar" flow-children="vertical"
            onGamepadDirection={event => {
              if (event.detail.button !== GamepadButton.DIR_RIGHT) return;
              const root = rootRef.current;
              const current = root?.ownerDocument.activeElement;
              if (!current?.closest(".codexSidebar") || current.matches("input")) return;
              // Keep search, pin and settings reachable before crossing the column boundary.
              const row = current.closest(".codexChatRow, .codexChatsTop, .codexHost");
              if (row && current !== row.lastElementChild) return;
              const target = root?.querySelector<HTMLElement>(".codexTranscriptScroller") ??
                root?.querySelector<HTMLElement>(".codexMain .codexButton");
              if (!target) return;
              event.preventDefault();
              event.stopPropagation();
              target.focus();
            }}>{navigation}</Focusable>}
          <Focusable className="codexMain" onCancelButton={event => {
            if (view === "chat" || event.defaultPrevented) return;
            event.preventDefault(); event.stopPropagation(); showChat();
          }}>
          {view === "chat" && taskTarget?.status === "approval" && taskTarget.threadId !== state.threadId && (
            <CodexButton
              className="codexTaskStatus"
              title={`${t(taskTarget.label)}: ${taskTarget.title}`}
              variant="quiet"
              onClick={() => void selectChat(taskTarget.threadId, true)}
            >
              <StatusDot status={taskTarget.status} />
              <span>{t(taskTarget.label)}</span>
              <span className="codexTaskTitle">{taskTarget.title}</span>
              <FaChevronRight aria-hidden="true" />
            </CodexButton>
          )}
          {view === "new" ? <NewChat key={state.sessionId} session={state.sessionId} paths={state.workspaces ?? []} back={showChats}
            open={id => { showChat(); void selectChat(id); }} /> :
          view === "menu" ? <div className="codexSheet">
            <CodexButton onClick={() => showChat()}><FaArrowLeft /> {t("Back")}</CodexButton>
            <strong>{state.thread}</strong>
            <CodexButton onClick={() => { togglePin(state.threadId); showChat(); }}><FaThumbtack /> {t(readMark(activeKey).pinned ? "Unpin chat" : "Pin chat")}</CodexButton>
            <CodexButton onClick={() => setView("new")}><FaPlus /> {t("New chat")}</CodexButton>
            <CodexButton onClick={() => setChoosingPC(true)}><FaDesktop /> {pcName || t("Choose a PC")}</CodexButton>
            <CodexButton onClick={openSettings}><FaCog /> {t("Settings")}</CodexButton>
          </div> : view === "stop" ? <div className="codexSheet">
            <strong>{t("Stop this task?")}</strong>
            <span>{t("This is not a pause. Send a new message to continue.")}</span>
            <CodexButton onClick={() => showChat()}>{t("Keep working")}</CodexButton>
            <CodexButton disabled={actionPending || state.status !== "working" || stopSession.current !== state.sessionId} variant="danger" onClick={() => { showChat(); void runAction("pause"); }}>{t("Pause")}</CodexButton>
          </div> : view === "chat" ? (
            <>
              <Focusable className="codexTopBar" flow-children="horizontal">
              {full && <CodexButton className="codexIconButton" title={t("Toggle sidebar")} variant="quiet" onClick={() => setSidebar(!sidebar)}><FaColumns /></CodexButton>}
              <Focusable
                aria-label={t("Chats")}
                className="codexChatHeader"
                {...{ focusable: true }}
                focusClassName="codexFocus"
                noFocusRing
                onActivate={showChats}
                onClick={showChats}
                onOKButton={showChats}
                ref={chatHeaderRef}
                role="button"
                tabIndex={0}
              >
                <span className="codexChatHeaderTitle">{state.thread || "Codex"}</span>
                <FaChevronDown className="codexChatHeaderIcon" />
              </Focusable>
              {state.status === "working" && <CodexButton className="codexIconButton" title={t("Pause")} variant="danger" onClick={() => {
                stopSession.current = state.sessionId;
                setView("stop");
              }}><FaStop /></CodexButton>}
              <CodexButton className="codexIconButton" title={t("Chat menu")} variant="quiet" onClick={() => setView("menu")}><FaEllipsisH /></CodexButton>
              <CodexButton className="codexIconButton" title={t(full ? "Compact panel" : "Full screen")} variant="quiet" onClick={() => {
                if (full) {
                  Navigation.NavigateBack();
                  window.setTimeout(() => Navigation.OpenQuickAccessMenu(999), 250);
                } else {
                  Navigation.Navigate(CHAT_ROUTE);
                  Navigation.CloseSideMenus();
                }
              }}>{full ? <FaCompress /> : <FaExpand />}</CodexButton>
              </Focusable>

              {state.status === "disconnected" && hasComputer && isAuthorized && (
                <div className="codexConnectionStatus" role="status">
                  <span>{state.connection?.reason === "auth" ? t("Check authorization")
                    : state.connection?.reason === "host" ? t("Check Codex on PC")
                    : state.connection?.reason === "network" ? t("Check network")
                    : state.connection?.phase === "reconnecting" ? t("Reconnecting...")
                    : state.connection?.phase === "connecting" ? t("Connecting...") : t("Offline")}</span>
                  <CodexButton className="codexIconButton" title={t("Reconnect")} variant="quiet" onClick={controller.runConnect}>
                    <FaRedoAlt />
                  </CodexButton>
                </div>
              )}

              <TranscriptScroller
                sessionId={state.sessionId}
                threadId={state.threadId}
                lastReadId={readMark(activeKey).lastItem}
                key={state.threadId}
                status={state.status}
                items={transcript}
                onExitTop={() => chatHeaderRef.current?.focus()}
                onExitLeft={full && sidebar ? focusSidebar : undefined}
                onExitBottom={focusResponse}
                onLoadOlder={state.historyCursor ? runLoadHistory : undefined}
                loadingOlder={historyLoading}
              />

              {state.pendingInput && (
                <RequestInput key={state.sessionId + state.pendingInput.id} request={state.pendingInput}
                  formKey={JSON.stringify([activeKey, state.sessionId, state.pendingInput.id])}
                  onSubmit={(payload) => runAction(state.pendingInput?.async ? "answerForm" : "answer", payload)}
                  onDismiss={() => runAction("dismissForm", JSON.stringify({ requestId: state.pendingInput?.id }))} />
              )}

              {state.approvalText && (
                <div className="codexApproval">
                  <div className="codexApprovalTitle">{t("Approval required")}</div>
                  <div className="codexApprovalBody">{t(state.approvalText)}</div>
                  {state.command && <code className="codexCode">{state.command}</code>}
                  <div className="codexApprovalActions">
                    <CodexButton disabled={actionPending} variant="danger" onClick={() => runAction("deny", state.approvalRequest?.id)}>{t("Deny")}</CodexButton>
                    <CodexButton disabled={actionPending} variant="primary" onClick={() => runAction("approve", state.approvalRequest?.id)}>{t("Approve")}</CodexButton>
                  </div>
                </div>
              )}

              {phrasesOpen && (
                <Focusable className="codexPhrases" onCancelButton={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  closePhrases();
                }}>
                  {[t("Continue as planned."), t("Review the changes."), t("Run the tests."), t("What's left to do?")].map(phrase => (
                    <CodexButton key={phrase} title={phrase} onClick={() => {
                      setReply(appendQuickReply(reply, phrase));
                      closePhrases();
                    }}>{phrase}</CodexButton>
                  ))}
                </Focusable>
              )}
              {state.status === "working" && !phrasesOpen && <span className="codexMuted">{t("This message will steer the current task")}</span>}
              {!state.pendingInput && !state.approvalText && <Focusable className="codexComposer" flow-children="horizontal">
                <div className="codexMessageField">
                <TextField
                  aria-label={t("Message")}
                  disabled={!draftReady}
                  bShowClearAction={false}
                  placeholder={hasComputer ? t("Message Codex") : t("Configure connection first")}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                />
                </div>
                <CodexButton className="codexIconButton" title={t("Quick replies")} disabled={!allowPhrases} variant="quiet" onClick={() => {
                  if (phrasesOpen) return closePhrases();
                  setQuickThread(state.threadId);
                }}><FaBolt /></CodexButton>
                <CodexButton className="codexIconButton" disabled={!canSend} title={t("Send")} variant="primary" onClick={() => runAction("reply", reply)}>
                  <FaArrowUp />
                </CodexButton>
              </Focusable>}
            </>
          ) : navigation}

          {actionMessage && <div className="codexInlineError">{t(actionMessage)}</div>}
          {draftWarning && <div className="codexInlineError" role="status">{t(draftWarning)}</div>}
          {selectionError && <div className="codexInlineError">{selectionError}</div>}

        </Focusable>
        </div>
  );
  return full ? <Focusable flow-children="horizontal">{content}</Focusable>
    : <PanelSection><PanelSectionRow>{content}</PanelSectionRow></PanelSection>;
};

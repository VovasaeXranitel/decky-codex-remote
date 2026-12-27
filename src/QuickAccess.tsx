import { t } from "./i18n";
import { Focusable, Navigation, PanelSection, PanelSectionRow, TextField } from "@decky/ui";
import { type FC, useEffect, useRef, useState } from "react";
import {
  FaChevronDown,
  FaChevronRight,
  FaCommentDots,
  FaDesktop,
  FaBolt,
  FaPlus,
  FaArrowLeft,
  FaExpand,
  FaCog,
  FaPaperPlane,
  FaPause,
  FaThumbtack,
  FaRedoAlt,
} from "react-icons/fa";

import { CodexButton, StatusDot, TranscriptScroller } from "./components";
import { RequestInput } from "./RequestInput";
import { ConnectPanel } from "./ConnectPanel";
import { startChat } from "./api";
import { appendQuickReply } from "./draft-logic";
import { markKey, readMark, unread } from "./chat-logic";
import { CHAT_ROUTE, SETTINGS_ROUTE } from "./routes";
import { canSendMessage } from "./session-logic";
import { getTaskTarget } from "./task-logic";
import { useCodexRemote } from "./useCodexRemote";

type QamView = "chat" | "chats" | "new";

const NewChat: FC<{ paths: string[]; session: string; back: () => void; open: (id: string) => void }> =
  ({ paths, session, back, open }) => {
    const [cwd, choose] = useState("");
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
    return <div className="codexChats">
      <CodexButton disabled={busy} title={t("Back to chats")} onClick={back}>‹ {t("Chats")}</CodexButton>
      {cwd ? <>
        <CodexButton disabled={busy} className="codexPath" title={t("Change folder")} onClick={() => choose("")}>{cwd}</CodexButton>
        <TextField placeholder={t("Message Codex")} disabled={busy} value={text} onChange={e => edit(e.target.value)} />
        <CodexButton variant="primary" disabled={busy || !text.trim() || !paths.includes(cwd)} onClick={start}>
          {busy ? t("Starting...") : t("Start chat")}
        </CodexButton>
      </> : <>
        <div className="codexSectionTitle">{t("Recent folders")}</div>
        {paths.map(path => <CodexButton className="codexPath" key={path} title={path} onClick={() => choose(path)}>{path}</CodexButton>)}
      </>}
      {error && <div className="codexInlineError">{error}</div>}
    </div>;
  };

export const QuickAccess: FC<{ full?: boolean }> = ({ full = false }) => {
  const controller = useCodexRemote();
  const [view, setView] = useState<QamView>("chat");
  const [choosingPC, setChoosingPC] = useState(false);
  const chatHeaderRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectingRef = useRef(false);
  const focusGeneration = useRef(0);
  const [selectionError, setSelectionError] = useState("");
  const [quickThread, setQuickThread] = useState<string | null>(null);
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
  const allowPhrases = draftReady && state.status === "idle" && !actionPending && !state.pendingInput && !state.approvalText;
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
    setView(full ? "chat" : "chats");
    if (full) window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(".codexChatItem-active")?.focus());
  };

  const selectChat = async (threadId: string, focusTask = false) => {
    if (selectingRef.current) return;
    selectingRef.current = true;
    setSelectionError("");
    const generation = ++focusGeneration.current;
    try {
      const selected = await runSelectThread(threadId);
      if (selected === true && generation === focusGeneration.current) {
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
      {setup ? <ConnectPanel c={controller} onSelect={() => {
        setChatQuery("");
        setChoosingPC(false);
        showChats();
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
    view === "new" ? <NewChat key={state.sessionId} session={state.sessionId} paths={state.workspaces ?? []} back={showChats}
      open={id => { showChats(); void selectChat(id); }} /> : (
            <div className="codexChats">
              <Focusable className="codexChatsTop" flow-children="horizontal">
                <CodexButton title={full ? t("Back") : t("Chat")} variant="quiet" onClick={() => full ? Navigation.NavigateBack() : showChat()}>{full ? <FaArrowLeft /> : <FaCommentDots />} {full ? t("Back") : t("Chat")}</CodexButton>
                {!!state.workspaces?.length && <CodexButton title={t("New chat")} onClick={() => setView("new")}><FaPlus /> {t("New chat")}</CodexButton>}
                <CodexButton title={t("Choose a PC")} className="codexIconButton" variant="quiet" onClick={() => setChoosingPC(true)}><FaDesktop /></CodexButton>
              </Focusable>
              <div className="codexChatSearch">
                <TextField
                  label={t("Find chat")}
                  value={chatQuery}
                  onChange={(event) => setChatQuery(event.target.value)}
                />
              </div>
              <div className="codexChatList">
                {chats.map(({thread, mark}) => (
                  <Focusable flow-children="horizontal" className="codexChatRow" key={thread.id}>
                  <Focusable
                    className={`codexChatItem${thread.active ? " codexChatItem-active" : ""}`}
                    focusClassName="codexFocus"
                    onActivate={() => void selectChat(thread.id)}
                    onClick={() => void selectChat(thread.id)}
                    onOKButton={() => void selectChat(thread.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <StatusDot status={thread.status} />
                    <span className="codexChatTitle">{thread.title || t("Untitled chat")}</span>
                    {unread(mark, thread.updatedAt) && <span className="codexUnread" aria-label={t("Unread")} />}
                  </Focusable>
                  <CodexButton className="codexIconButton" variant={mark.pinned ? "primary" : "quiet"}
                    title={mark.pinned ? t("Unpin chat") : t("Pin chat")} disabled={!keyFor(thread.id)}
                    onClick={() => togglePin(thread.id)}>
                    <FaThumbtack style={{ opacity: mark.pinned ? 1 : .45 }} />
                  </CodexButton>
                  </Focusable>
                ))}
                {!visibleThreads.length && <div className="codexMuted">{t("No matching chats.")}</div>}
              </div>
            </div>
    )
  );
  const content = (
        <div ref={rootRef} data-thread-id={state.threadId} className={`codexQam${state.pendingInput || state.approvalText ? " codexQam-awaiting" : ""}`}>
          {full && <aside className="codexSidebar">{navigation}</aside>}
          <div className="codexMain">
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
          {full || view === "chat" ? (
            <>
              <Focusable className="codexTopBar" flow-children="horizontal">
              <Focusable
                aria-label={t("Chats")}
                className="codexChatHeader"
                {...{ focusable: true }}
                focusClassName="codexFocus"
                onActivate={showChats}
                onClick={showChats}
                onOKButton={showChats}
                ref={chatHeaderRef}
                role="button"
                tabIndex={0}
              >
                <StatusDot status={state.status} />
                <span className="codexChatHeaderTitle">{state.thread || "Codex"}</span>
                <span className="codexMuted">{state.status === "working" ? t("Working") : ""}</span>
                <FaChevronDown className="codexChatHeaderIcon" />
              </Focusable>
              {!full && <CodexButton className="codexIconButton" title={t("Full screen")} variant="quiet" onClick={() => {
                Navigation.Navigate(CHAT_ROUTE);
                Navigation.CloseSideMenus();
              }}><FaExpand /></CodexButton>}
              <CodexButton className="codexIconButton" title={t("Settings")} variant="quiet" onClick={openSettings}><FaCog /></CodexButton>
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
                items={transcript}
                onExitTop={() => chatHeaderRef.current?.focus()}
                onExitBottom={focusResponse}
                onLoadOlder={state.historyCursor ? runLoadHistory : undefined}
                loadingOlder={historyLoading}
              />

              {state.pendingInput && (
                <RequestInput key={state.pendingInput.id} request={state.pendingInput} onSubmit={(payload) => runAction("answer", payload)} />
              )}

              {state.approvalText && (
                <div className="codexApproval">
                  <div className="codexApprovalTitle">{t("Approval required")}</div>
                  <div className="codexApprovalBody">{t(state.approvalText)}</div>
                  {state.command && <code className="codexCode">{state.command}</code>}
                  <div className="codexApprovalActions">
                    <CodexButton disabled={actionPending} variant="primary" onClick={() => runAction("approve", state.approvalRequest?.id)}>{t("Approve")}</CodexButton>
                    <CodexButton disabled={actionPending} variant="danger" onClick={() => runAction("deny", state.approvalRequest?.id)}>{t("Deny")}</CodexButton>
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
                <CodexButton
                  className="codexIconButton"
                  disabled={!canSend}
                  title={t("Send")}
                  variant="primary"
                  onClick={() => runAction("reply", reply)}
                >
                  <FaPaperPlane />
                </CodexButton>
                {allowPhrases ? (
                  <CodexButton className="codexIconButton" title={t("Quick replies")} variant="quiet" onClick={() => {
                    if (phrasesOpen) return closePhrases();
                    setQuickThread(state.threadId);
                  }}>
                    <FaBolt />
                  </CodexButton>
                ) : <CodexButton
                  className="codexIconButton"
                  disabled={actionPending || state.status !== "working"}
                  title={t("Pause")}
                  variant="quiet"
                  onClick={() => runAction("pause")}
                >
                  <FaPause />
                </CodexButton>}
              </Focusable>}
            </>
          ) : navigation}

          {actionMessage && <div className="codexInlineError">{t(actionMessage)}</div>}
          {draftWarning && <div className="codexInlineError" role="status">{t(draftWarning)}</div>}
          {selectionError && <div className="codexInlineError">{selectionError}</div>}

        </div>
        </div>
  );
  return full ? <Focusable flow-children="horizontal">{content}</Focusable>
    : <PanelSection><PanelSectionRow>{content}</PanelSectionRow></PanelSection>;
};

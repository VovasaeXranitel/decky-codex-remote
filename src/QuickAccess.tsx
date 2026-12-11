import { Focusable, Navigation, PanelSection, PanelSectionRow, TextField } from "@decky/ui";
import { type FC, useRef, useState } from "react";
import {
  FaChevronDown,
  FaCommentDots,
  FaComments,
  FaCog,
  FaPaperPlane,
  FaPause,
} from "react-icons/fa";

import { CodexButton, StatusDot, TranscriptScroller } from "./components";
import { RequestInput } from "./RequestInput";
import { SETTINGS_ROUTE } from "./routes";
import { canSendMessage } from "./session-logic";
import { useCodexRemote } from "./useCodexRemote";

type QamView = "chat" | "chats";

export const QuickAccess: FC = () => {
  const controller = useCodexRemote();
  const [view, setView] = useState<QamView>("chat");
  const chatHeaderRef = useRef<HTMLDivElement | null>(null);
  const {
    actionMessage,
    chatQuery,
    hasEndpoint,
    hasSecureToken,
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
  const canSend = canSendMessage({
    hasEndpoint,
    hasSecureToken,
    reply,
    status: state.status,
    threadId: state.threadId,
  });

  const showChat = () => {
    setView("chat");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => chatHeaderRef.current?.focus());
    });
  };

  const openSettings = () => {
    Navigation.Navigate(SETTINGS_ROUTE);
    Navigation.CloseSideMenus();
  };

  return (
    <PanelSection>
      <PanelSectionRow>
        <div className={`codexQam${state.pendingInput || state.approvalText ? " codexQam-awaiting" : ""}`}>
          {view === "chat" ? (
            <>
              <Focusable
                aria-label="Change active chat"
                className="codexChatHeader"
                focusClassName="codexFocus"
                onActivate={() => setView("chats")}
                onClick={() => setView("chats")}
                onOKButton={() => setView("chats")}
                ref={chatHeaderRef}
                role="button"
                tabIndex={0}
              >
                <StatusDot status={state.status} />
                <span className="codexChatHeaderTitle">{state.thread || "Codex"}</span>
                <FaChevronDown className="codexChatHeaderIcon" />
              </Focusable>

              <TranscriptScroller
                items={transcript}
                onExitTop={() => chatHeaderRef.current?.focus()}
                onLoadOlder={state.historyCursor ? runLoadHistory : undefined}
                loadingOlder={historyLoading}
              />

              {state.pendingInput && (
                <RequestInput key={state.pendingInput.id} request={state.pendingInput} onSubmit={(payload) => runAction("answer", payload)} />
              )}

              {state.approvalText && (
                <div className="codexApproval">
                  <div className="codexApprovalTitle">Approval required</div>
                  <div className="codexApprovalBody">{state.approvalText}</div>
                  {state.command && <code className="codexCode">{state.command}</code>}
                  <div className="codexApprovalActions">
                    <CodexButton variant="primary" onClick={() => runAction("approve", state.approvalRequest?.id)}>Approve</CodexButton>
                    <CodexButton variant="danger" onClick={() => runAction("deny", state.approvalRequest?.id)}>Deny</CodexButton>
                  </div>
                </div>
              )}

              <div className="codexComposer">
                <input
                  aria-label="Message"
                  className="codexInput"
                  placeholder={hasEndpoint ? "Message Codex" : "Configure connection first"}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && canSend) runAction("reply", reply);
                  }}
                />
                <CodexButton
                  className="codexIconButton"
                  disabled={!canSend}
                  title="Send"
                  variant="primary"
                  onClick={() => runAction("reply", reply)}
                >
                  <FaPaperPlane />
                </CodexButton>
                <CodexButton
                  className="codexIconButton"
                  disabled={state.status !== "working"}
                  title="Pause"
                  variant="quiet"
                  onClick={() => runAction("pause")}
                >
                  <FaPause />
                </CodexButton>
              </div>
            </>
          ) : (
            <div className="codexChats">
              <div className="codexChatsTop">
                <div className="codexSectionTitle">Chats</div>
                <StatusDot status={state.status} withLabel />
              </div>
              <div className="codexChatSearch">
                <TextField
                  label="Find chat"
                  value={chatQuery}
                  onChange={(event) => setChatQuery(event.target.value)}
                />
              </div>
              <div className="codexChatList">
                {visibleThreads.map((thread) => (
                  <Focusable
                    className={`codexChatItem${thread.active ? " codexChatItem-active" : ""}`}
                    focusClassName="codexFocus"
                    key={thread.id}
                    onActivate={async () => {
                      await runSelectThread(thread.id);
                      showChat();
                    }}
                    onClick={async () => {
                      await runSelectThread(thread.id);
                      showChat();
                    }}
                    onOKButton={async () => {
                      await runSelectThread(thread.id);
                      showChat();
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <StatusDot status={thread.status} />
                    <span className="codexChatTitle">{thread.title || "Untitled chat"}</span>
                  </Focusable>
                ))}
                {!visibleThreads.length && <div className="codexMuted">No matching chats.</div>}
              </div>
            </div>
          )}

          {actionMessage && <div className="codexInlineError">{actionMessage}</div>}

          <div className="codexQamNav">
            <CodexButton
              className={view === "chat" ? "codexButton-active" : ""}
              title="Chat"
              variant="quiet"
              onClick={showChat}
            >
              <FaCommentDots /> Chat
            </CodexButton>
            <CodexButton
              className={view === "chats" ? "codexButton-active" : ""}
              title="Chats"
              variant="quiet"
              onClick={() => setView("chats")}
            >
              <FaComments /> Chats
            </CodexButton>
            <CodexButton title="Settings" variant="quiet" onClick={openSettings}>
              <FaCog /> Settings
            </CodexButton>
          </div>
        </div>
      </PanelSectionRow>
    </PanelSection>
  );
};

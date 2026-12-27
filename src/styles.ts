export const styles = `
.codexRoot {
  font-family: "Motiva Sans", "Noto Sans", sans-serif;
  color: #dbdde1;
  font-size: 12px;
  letter-spacing: 0;
}

/* Steam themes can force a bitmap font on every descendant, including Cyrillic text. */
.codexRoot * {
  box-sizing: border-box;
  letter-spacing: 0;
  font-family: "Motiva Sans", "Noto Sans", sans-serif !important;
}
.codexRoot :is(code, pre, .codexTranscriptCode, .codexEndpoint),
.codexRoot :is(code, pre, .codexTranscriptCode) * {
  font-family: ui-monospace, "DejaVu Sans Mono", monospace !important;
}

.codexQam {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.codexMain { display: flex; flex-direction: column; min-width: 0; gap: 8px; }
.codexTopBar { display: grid; grid-template-columns: minmax(0, 1fr) 36px 36px; gap: 6px; align-items: center; }
.codexDetailTools { position: sticky; top: 0; display: flex; align-items: center; background: #20252b; }
.codexDetailTools button { background: transparent; color: #eef0f2; border: 0; min-width: 34px; height: 36px; }
.codexDetailTools button:disabled { opacity: .35; }
.codexFull { position: absolute; inset: 0; background: #101216; padding: 48px 24px 52px; }
.codexFull .codexQam { display: grid; grid-template-columns: 29% minmax(0, 1fr); gap: 22px; height: calc(100vh - 100px); }
.codexFull .codexSidebar { min-width: 0; overflow-y: auto; padding: 0 16px 0 0; border-right: 1px solid #303439; }
.codexFull .codexMain { min-height: 0; overflow-y: auto; }
.codexFull .codexTopBar { grid-template-columns: minmax(0, 1fr) 36px; }
.codexFull .codexHistoryFrame { flex: 1; min-height: 120px; }
.codexFull .codexQam .codexMain .codexTranscriptScroller { height: 100%; min-height: 0; padding: 14px; }
.codexFull .codexTranscriptBody { font-size: 15px; line-height: 1.53; }
.codexFull .codexTranscriptCode, .codexFull .codexDetail pre { font-size: 13px; }
.codexFull .codexTranscriptMeta, .codexFull .codexChatTitle { font-size: 13px; }
.codexFull .codexChatHeaderTitle { font-size: 17px; }
.codexFull .codexChatList { max-height: none; }
.codexFull .codexChatRow .codexChatTitle { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.codexFull .codexChatRow .codexChatItem { padding: 8px; }
.codexTranscriptBody strong { color: #fff; }
.codexTranscriptBody code { background: #272d35; padding: 1px 3px; border-radius: 3px; }
.codexRoot .codexMessageField input { background: #20252c !important; color: #eef0f2 !important; }
.codexFull .codexTranscriptList { gap: 18px; max-width: 760px; margin: auto; }
.codexChatHeader {
  align-items: center;
  background: transparent;
  border: 1px solid transparent;
  border-bottom-color: rgba(255, 255, 255, .10);
  border-radius: 4px;
  color: #f3f4f5;
  display: grid;
  gap: 8px;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  min-height: 38px;
  padding: 3px 6px 7px;
}

.codexChatHeaderTitle {
  font-size: 13px;
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.codexChatHeaderIcon { color: #858b95; font-size: 11px; }
.codexConnectionStatus { align-items: center; color: #9097a1; display: flex; font-size: 11px; gap: 7px; justify-content: space-between; }

.codexTaskStatus { justify-content: flex-start; gap: 7px; }
.codexTaskStatus > :not(.codexTaskTitle) { flex-shrink: 0; }
.codexTaskTitle { color: #9097a1; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.codexStatus { align-items: center; color: #9da3ad; display: inline-flex; flex: 0 0 auto; font-size: 10px; gap: 6px; }
.codexStatusDot { border-radius: 50%; display: inline-block; height: 7px; width: 7px; }
.codexStatusDot-disconnected { background: #646a74; }
.codexStatusDot-idle { background: #9aa0aa; }
.codexStatusDot-working { background: #62b779; }
.codexStatusDot-approval { background: #d0ba73; }

.codexHistoryFrame { position: relative; min-width: 0; }
.codexTranscriptItem[data-detail] { cursor: pointer; }
.codexTranscriptItem[data-detail] .codexTranscriptBody { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.codexDetail { position: absolute; inset: 0; background: #111419; overflow: auto; border: 1px solid #747d89; border-radius: 5px; }
.codexDetailBack { position: sticky; top: 0; width: 100%; background: #20252b; color: #eef0f2; border: none; text-align: left; padding: 9px; }
.codexDetail pre { padding: 8px; margin: 0; font: 11px/1.5 monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.codexDetail .added { color: #93dfb1; }
.codexDetail .removed { color: #f3a5a5; }
.codexTranscriptScroller {
  background: #111419;
  border: 1px solid #242930;
  border-radius: 5px;
  height: clamp(240px, calc(100vh - 174px), 420px);
  min-height: 240px;
  overflow-x: hidden;
  overflow-y: auto;
  overflow-anchor: none;
  overscroll-behavior: contain;
  padding: 6px 7px;
  scrollbar-color: #4b525d transparent;
  scrollbar-width: thin;
  touch-action: pan-y;
}

.codexTranscriptScrollerFocus,
.codexTranscriptScroller:focus {
  border-color: #747d89;
  box-shadow: inset 0 0 0 1px #747d89;
  outline: none;
}

.codexTranscriptScroller::-webkit-scrollbar { width: 5px; }
.codexQam-awaiting .codexTranscriptScroller { height: min(24vh, 180px); min-height: 120px; }
.codexTranscriptScroller::-webkit-scrollbar-track { background: transparent; }
.codexTranscriptScroller::-webkit-scrollbar-thumb { background: #4b525d; border-radius: 3px; }
.codexTranscriptList { display: flex; flex-direction: column; gap: 9px; }

.codexTranscriptItem {
  border-left: 2px solid transparent;
  color: #d7d9dd;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 4px 4px 8px;
}

.codexTranscriptItem-assistant { padding: 4px; border: 0; gap: 6px; }
.codexTranscriptItem-assistant .codexTranscriptMeta { color: #85d9bd; }
.codexTranscriptItem-user { align-self: flex-end; max-width: 90%; border: 0; border-radius: 8px; padding: 8px 11px; background: #232e3b; }
.codexTranscriptItem-user .codexTranscriptMeta { color: #b7cde8; }
.codexTranscriptItem-command,
.codexTranscriptItem-tool,
.codexTranscriptItem-file { background: #171a20; border-left-color: #7e8795; padding-bottom: 7px; padding-top: 7px; }
.codexTranscriptItem-error { background: #21171a; border-left-color: #a95d69; padding-bottom: 7px; padding-top: 7px; }
.codexTranscriptItem-approval { background: #201d15; border-left-color: #c5aa5c; padding-bottom: 7px; padding-top: 7px; }

.codexTranscriptMeta { align-items: center; color: #acb6c1; display: flex; font-size: 11px; font-weight: 600; justify-content: space-between; overflow-wrap: anywhere; }
.codexTranscriptState { color: #7f8691; font-size: 9px; font-weight: 500; }
.codexTranscriptBody { color: #e2e5e9; font-size: 13px; line-height: 1.46; overflow-wrap: anywhere; white-space: pre-wrap; }
.codexTranscriptBody code, .codexTranscriptCode { color: #cbd0d8; font-family: ui-monospace, "DejaVu Sans Mono", monospace; font-size: .92em; }
.codexMessageField input::placeholder { color: #acb6c1 !important; font-style: normal !important; }
.codexSettingsRoot .codexButton { height: auto; min-height: 36px; padding: 7px 12px; font-size: 13px; }
.codexEmptyTranscript { align-items: center; color: #858b95; display: flex; justify-content: center; min-height: 220px; text-align: center; }

.codexApproval {
  background: #1b1913;
  border-left: 2px solid #c5aa5c;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 9px;
}
.codexApprovalTitle { color: #f0f1f2; font-size: 11px; font-weight: 650; }
.codexApprovalBody { color: #c9cbd0; font-size: 11px; line-height: 1.35; overflow-wrap: anywhere; }
.codexApprovalActions { display: grid; gap: 7px; grid-template-columns: 1fr 1fr; }
.codexQuestions, .codexQuestion { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.codexQuestions { border-top: 1px solid #303640; padding-top: 8px; max-height: 240px; overflow-y: auto; }
.codexQuestionOption { height: auto; min-height: 34px; padding: 8px; white-space: normal; overflow-wrap: anywhere; text-align: left; justify-content: flex-start; }
.codexQuestionOption-selected { background: #28333d; border-color: #8b9dad; }
.codexHistoryLoad { background: transparent; border: 0; color: #aab4c1; padding: 8px; font: inherit; cursor: pointer; }

.codexPhrases { display: grid; gap: 6px; grid-template-columns: minmax(0, 1fr); }
.codexComposer { display: grid; gap: 7px; grid-template-columns: minmax(0, 1fr) 36px 36px; }
.codexMessageField, .codexMessageField > div { min-width: 0; width: 100%; }
.codexMessageField input {
  background: #171a20;
  border: 1px solid #303640;
  border-radius: 4px;
  color: #eef0f2;
  font-size: 12px;
  height: 36px;
  min-width: 0;
  outline: none;
  padding: 0 9px;
  width: 100%;
}
.codexMessageField input:focus { border-color: #838c98; box-shadow: inset 0 0 0 1px #838c98; }

.codexButton {
  align-items: center;
  background: #171a20;
  border: 1px solid #303640;
  border-radius: 4px;
  color: #d7dae0;
  display: flex;
  font-size: 11px;
  font-weight: 600;
  gap: 6px;
  height: 34px;
  justify-content: center;
  min-width: 0;
  padding: 0 9px;
}
.codexButton-primary { background: #252b34; border-color: #596373; color: #f3f4f6; }
.codexButton-quiet { background: transparent; border-color: #272d35; color: #b6bbc4; }
.codexButton-danger { background: #21171a; border-color: #5c343c; color: #efd8dc; }
.codexButton-disabled { opacity: .42; }
.codexFocus, .codexButton:focus { border-color: #9aa3af; box-shadow: inset 0 0 0 1px #9aa3af; color: #fff; outline: none; }
.codexIconButton { padding: 0; width: 36px; }
.codexSetup, .codexConnect { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.codexSetup { padding: 8px 2px; }
.codexFull .codexSetup { max-width: 380px; margin: auto; max-height: 100%; overflow-y: auto; }
.codexSetup > .codexIconButton { align-self: flex-end; flex-shrink: 0; }
.codexConnect { color: #b6bbc4; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
.codexConnect strong { font-size: 16px; color: #f3f4f6; }
.codexConnect .codexButton { height: auto; min-height: 38px; padding: 8px; font-size: 13px; }
.codexConnect .codexPC { display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: 8px; }
.codexPC small { color: #81d8bf; }
.codexPC.codexButton-disabled small { color: #b6bbc4; }
.codexChatsTop { flex-wrap: wrap; }

.codexInlineError { color: #d89aa4; font-size: 10px; line-height: 1.3; padding: 0 2px; }

.codexButton.codexPath { height: auto; min-height: 36px; padding: 8px; overflow-wrap: anywhere; justify-content: flex-start; }
.codexTaskStatus ~ .codexHistoryFrame .codexTranscriptScroller { height: max(180px, calc(100vh - 216px)); min-height: 180px; }

.codexChatRow { display: grid; grid-template-columns: minmax(0, 1fr) 36px; gap: 6px; align-items: center; }
.codexChatRow .codexChatItem { grid-template-columns: auto minmax(0, 1fr) auto; }
.codexUnread { width: 7px; height: 7px; background: #64d5ba; border-radius: 50%; }
.codexChats { display: flex; flex-direction: column; gap: 8px; }
.codexChatsTop { align-items: center; display: flex; gap: 8px; justify-content: space-between; }
.codexSectionTitle { color: #f0f1f2; font-size: 13px; font-weight: 650; }
.codexChatSearch input, .codexChatSearch .DialogInput { background: #171a20 !important; border: 1px solid #303640 !important; box-shadow: none !important; color: #eef0f2 !important; min-height: 36px !important; }
.codexChatList { display: flex; flex-direction: column; gap: 7px; max-height: 430px; overflow-y: auto; }
.codexChatItem { align-items: center; background: #14171c; border: 1px solid #292f37; border-radius: 4px; color: #dfe1e4; display: grid; gap: 8px; grid-template-columns: auto minmax(0, 1fr); min-height: 38px; padding: 0 9px; }
.codexChatItem-active { background: #222831; border-color: #586271; }
.codexChatTitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.codexSettingsRoot { color: #dbdde1; letter-spacing: 0; }
.codexSettingsRoot * { box-sizing: border-box; letter-spacing: 0; }
.codexSettingsPage { display: flex; flex-direction: column; gap: 8px; }
.codexSettingsActions { display: flex; flex-wrap: wrap; gap: 7px; }
.codexSettingsActions .codexButton { min-width: 112px; }
.codexButton-active { background: #272d36; border-color: #5a6473; color: #fff; }
.codexEndpoint { color: #8f96a0; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; overflow-wrap: anywhere; }
.codexNotice { border-left: 2px solid #c5aa5c; color: #c8cbd0; font-size: 11px; line-height: 1.35; padding: 5px 8px; }
.codexDiagnosticList, .codexActivityList { display: flex; flex-direction: column; gap: 7px; }
.codexDiagnosticRow { align-items: flex-start; border-bottom: 1px solid rgba(255,255,255,.08); display: grid; gap: 8px; grid-template-columns: auto minmax(0, 1fr); padding: 7px 0; }
.codexDiagnosticLabel { color: #e7e8ea; font-size: 12px; font-weight: 600; }
.codexDiagnosticMessage, .codexMuted { color: #9097a1; font-size: 11px; line-height: 1.35; }
.codexActivityItem { border-bottom: 1px solid rgba(255,255,255,.08); color: #bfc3c9; font-size: 11px; line-height: 1.4; padding: 6px 0; }
.codexCode { background: #111419; border: 1px solid #292f37; color: #d6d9de; display: block; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; margin-top: 7px; padding: 8px; white-space: pre-wrap; word-break: break-word; }
`;

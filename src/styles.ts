export const styles = `
.codexRoot {
  color: #dbdde1;
  font-size: 12px;
  letter-spacing: 0;
}

.codexRoot * { box-sizing: border-box; letter-spacing: 0; }

.codexQam {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.codexChatHeader {
  align-items: center;
  background: transparent;
  border: 1px solid transparent;
  border-bottom-color: rgba(255, 255, 255, .10);
  border-radius: 4px;
  color: #f3f4f5;
  display: grid;
  gap: 8px;
  grid-template-columns: auto minmax(0, 1fr) auto;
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

.codexStatus { align-items: center; color: #9da3ad; display: inline-flex; flex: 0 0 auto; font-size: 10px; gap: 6px; }
.codexStatusDot { border-radius: 50%; display: inline-block; height: 7px; width: 7px; }
.codexStatusDot-disconnected { background: #646a74; }
.codexStatusDot-idle { background: #9aa0aa; }
.codexStatusDot-working { background: #62b779; }
.codexStatusDot-approval { background: #d0ba73; }

.codexTranscriptScroller {
  background: #111419;
  border: 1px solid #242930;
  border-radius: 5px;
  height: min(48vh, 390px);
  min-height: 240px;
  overflow-x: hidden;
  overflow-y: auto;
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

.codexTranscriptItem-assistant { border-left-color: #69717d; }
.codexTranscriptItem-user { border-left-color: #4f7f9b; }
.codexTranscriptItem-command,
.codexTranscriptItem-tool,
.codexTranscriptItem-file { background: #171a20; border-left-color: #7e8795; padding-bottom: 7px; padding-top: 7px; }
.codexTranscriptItem-error { background: #21171a; border-left-color: #a95d69; padding-bottom: 7px; padding-top: 7px; }
.codexTranscriptItem-approval { background: #201d15; border-left-color: #c5aa5c; padding-bottom: 7px; padding-top: 7px; }

.codexTranscriptMeta { align-items: center; color: #9ca2ac; display: flex; font-size: 10px; font-weight: 650; justify-content: space-between; }
.codexTranscriptState { color: #7f8691; font-size: 9px; font-weight: 500; }
.codexTranscriptBody { color: #dadce0; font-size: 12px; line-height: 1.38; overflow-wrap: anywhere; white-space: pre-wrap; }
.codexTranscriptCode { color: #cbd0d8; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10px; }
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

.codexComposer { display: grid; gap: 7px; grid-template-columns: minmax(0, 1fr) 36px 36px; }
.codexInput {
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
.codexInput:focus { border-color: #838c98; box-shadow: inset 0 0 0 1px #838c98; }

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

.codexInlineError { color: #d89aa4; font-size: 10px; line-height: 1.3; padding: 0 2px; }

.codexQamNav {
  border-top: 1px solid rgba(255, 255, 255, .10);
  display: grid;
  gap: 7px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding-top: 8px;
}
.codexQamNav .codexButton-active { background: #272d36; border-color: #5a6473; color: #fff; }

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
.codexMode { display: grid; gap: 7px; grid-template-columns: 1fr 1fr; }
.codexMode .codexButton-active { background: #272d36; border-color: #5a6473; color: #fff; }
.codexEndpoint { color: #8f96a0; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; overflow-wrap: anywhere; }
.codexNotice { border-left: 2px solid #c5aa5c; color: #c8cbd0; font-size: 11px; line-height: 1.35; padding: 5px 8px; }
.codexDeviceList, .codexDiagnosticList, .codexActivityList { display: flex; flex-direction: column; gap: 7px; }
.codexDiagnosticRow { align-items: flex-start; border-bottom: 1px solid rgba(255,255,255,.08); display: grid; gap: 8px; grid-template-columns: auto minmax(0, 1fr); padding: 7px 0; }
.codexDiagnosticLabel { color: #e7e8ea; font-size: 12px; font-weight: 600; }
.codexDiagnosticMessage, .codexMuted { color: #9097a1; font-size: 11px; line-height: 1.35; }
.codexActivityItem { border-bottom: 1px solid rgba(255,255,255,.08); color: #bfc3c9; font-size: 11px; line-height: 1.4; padding: 6px 0; }
.codexCode { background: #111419; border: 1px solid #292f37; color: #d6d9de; display: block; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; margin-top: 7px; padding: 8px; white-space: pre-wrap; word-break: break-word; }
`;

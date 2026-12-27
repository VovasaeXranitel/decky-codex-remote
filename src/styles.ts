export const styles = `
.codexRoot {
  isolation:isolate;
  color-scheme:dark;
  background:#191a1d !important;
  font-family: "Motiva Sans", "Noto Sans", sans-serif !important;
  color: #dbdde1;
  font-size: 12px;
  letter-spacing: 0;
}
/* Paint through Decky's bottom gutter without growing its scrollable row. */
.codexRoot:not(.codexFull) {
  min-height:calc(100vh - 94px);
  box-shadow:0 0 0 8px #191a1d, 0 40px 0 8px #191a1d;
}

/* Steam themes can force a bitmap font on every descendant, including Cyrillic text. */
.codexRoot * {
  box-sizing: border-box;
  letter-spacing: 0 !important;
  font-family: "Motiva Sans", "Noto Sans", sans-serif !important;
}
.codexRoot :is(code, pre, .codexTranscriptCode, .codexEndpoint),
.codexRoot :is(code, pre, .codexTranscriptCode) * {
  font-family: ui-monospace, "DejaVu Sans Mono", monospace !important;
}


.codexQam, .codexMain, .codexChats, .codexSheet, .codexSetup, .codexConnect, .codexSettingsPage {
  display:flex; flex-direction:column; gap:8px; min-height:0; min-width:0;
}
.codexQam { height:calc(100vh - 94px); min-height:240px; color:#f0f1f3; font-size:13px; }
.codexMain { flex:1; position:relative; }
.codexMain > *, .codexChats > * { flex-shrink:0; }
.codexFull { position:absolute; inset:0; background:#18191b; padding:41px 0 45px; }
.codexFull .codexQam { height:calc(100vh - 86px); flex-direction:row; gap:0; }
.codexFull .codexSidebar { width:28%; max-width:340px; padding:6px 11px; background:#111214; border-right:1px solid #ffffff14; }
.codexFull .codexMain { padding:5px 17px 9px; }
.codexFull .codexTranscriptBody { font-size:15px; }
.codexTopBar, .codexChatsTop, .codexHost, .codexChatRow, .codexConnectionStatus {
  display:flex; gap:5px; align-items:center;
}
.codexTopBar, .codexChatsTop { border-bottom:1px solid #ffffff16; padding-bottom:6px; }
.codexButton, .codexChatHeader {
  display:flex; align-items:center; justify-content:center; min-width:0; gap:7px;
  min-height:34px; padding:6px 10px; font-size:13px;
  cursor:pointer; font-weight:500;
}
.codexButton-disabled { cursor:default; }
.codexButton-primary { font-weight:600; }
.codexIconButton { width:32px; min-height:32px; padding:0; font-size:14px; flex:none; }
.codexChatHeader { flex:1; justify-content:flex-start; padding:0 3px; }
.codexChatHeaderTitle, .codexChatTitle, .codexTaskTitle { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.codexChatHeaderTitle,.codexSectionTitle,.codexChatsTop strong { font-size:15px; font-weight:650; }
.codexFull .codexChatHeaderTitle,.codexFull .codexChatsTop strong { font-size:17px; }
.codexChatHeaderIcon { color:#bbbfc8; font-size:11px; flex:none; }
.codexConnectionStatus { justify-content:space-between; color:#ffda90; font-size:12px; }
.codexTaskStatus { justify-content:flex-start; }
.codexStatus { display:inline-flex; align-items:center; gap:7px; color:#cfd3db; font-size:12px; flex:none; }
.codexStatusDot,.codexUnread { height:7px; width:7px; border-radius:50%; flex:none; background:#8cc9ff; }
.codexStatusDot-idle { background:#75dba8; }
.codexStatusDot-approval { background:#ffcd75; }
.codexStatusDot-disconnected { background:#afaeb5; }
.codexHistoryFrame { flex:1 1 0; min-height:0; position:relative; }
.codexTranscriptScroller,.codexDetail {
  height:100%; overflow:auto; overflow-anchor: none; overscroll-behavior:contain;
  touch-action:pan-y; scrollbar-width:thin; scrollbar-color:#53555c transparent;
}
.codexTranscriptScrollerFocus,.codexTranscriptScroller:focus { box-shadow:inset 2px 0 #8bc7f5; outline:none; }
.codexTranscriptList { display:flex; flex-direction:column; gap:12px; margin:auto; padding:6px 7px; max-width:700px; }
.codexTranscriptItem, .codexTranscriptBody, .codexTranscriptMeta span { min-width:0; overflow-wrap:anywhere; }
.codexTranscriptScroller { overflow-x:hidden; }
.codexTranscriptMeta svg { flex:none; }
.codexTranscriptMeta > span:first-of-type { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.codexTranscriptBody { font-size:13px; line-height:1.5; white-space:pre-wrap; }
.codexTranscriptItem-user { background:#303237; align-self:flex-end; max-width:92%; border-radius:12px; padding:8px 12px; }
.codexTranscriptItem-error { color:#ffada5; }
.codexTranscriptItem-approval { color:#ffda8b; }
.codexTranscriptBody code { background:#ffffff0d; padding:1px 3px; border-radius:3px; }
.codexTranscriptMeta { display:flex; align-items:center; gap:8px; font-size:12px; color:#bdc2cb; }
.codexTranscriptMeta span svg { margin-left:6px; font-size:9px; }
.codexTranscriptState { font-size:11px; margin-left:auto; }
.codexTranscriptItem[data-detail] { cursor:pointer; padding:7px 0; }
.codexTranscriptItem[data-detail]:hover .codexTranscriptMeta { color:white; }
.codexLarge .codexMain .codexTranscriptBody { font-size:16px; }
.codexFull .codexLarge .codexMain .codexTranscriptBody { font-size:18px; }
.codexHistoryLoad,.codexDetailTools button { background:transparent; color:#cad3e2; border:none; font:inherit; min-width:32px; min-height:32px; }
.codexDetail { position:absolute; inset:0; background:#17181a; }
.codexDetailTools { position:sticky; top:0; display:flex; align-items:center; background:#282a2d; }
.codexDetailBack { flex:1; text-align:left; }
.codexDetailTools button:disabled { opacity:.4; }
.codexDetail pre,.codexCode { font:12px/1.5 monospace; white-space:pre-wrap; overflow-wrap:anywhere; padding:7px; }
.codexDetail .added,.codexSigned,.codexPC small { color:#85dcb0; }
.codexDetail .removed,.codexInlineError { color:#ffa8a3; }
.codexInlineError { font-size:12px; overflow-wrap:anywhere; }
.codexTail { position:absolute; bottom:5px; right:10px; }
.codexApproval,.codexQuestions,.codexQuestion,.codexPhrases {
  display:flex; flex-direction:column; gap:7px; overflow-wrap:anywhere;
}
.codexApproval,.codexQuestions,.codexPhrases { border-top:1px solid #ffffff21; padding:7px 0; max-height:65%; overflow:auto; }
.codexQuestion,.codexApproval > *,.codexQuestions > * { flex-shrink:0; }
.codexApprovalTitle { font-weight:600; color:#ffda8b; }
.codexApprovalActions { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.codexQuestionOption { justify-content:flex-start; text-align:left; }
.codexCode { background:#111214; }
.codexComposer { display:grid; grid-template-columns:minmax(0,1fr) 32px 32px; align-items:center; padding:4px; background:#2b2c30; border:1px solid #ffffff20; border-radius:15px; gap:4px; }
.codexComposer:focus-within { border-color:#95c7ea; }
.codexMessageField, .codexMessageField > div { min-width:0; width:100%; }
.codexChats { height:100%; }
.codexChatsTop > :first-child { margin-right:auto; }
.codexChatList { flex:1 1 0; overflow:auto; }
.codexChatItem { flex:1; justify-content:flex-start; font-weight:400; }
.codexChatRow { margin:3px 0; }
.codexGroup,.codexHost > :first-child { justify-content:flex-start; font-size:12px; flex:1; }
.codexGroup { width:100%; font-weight:600; }
.codexGroup > :last-child { margin-left:auto; }
.codexGroup svg,.codexHost svg { flex:none; }
.codexHost { border-top:1px solid #ffffff17; padding-top:5px; }
.codexSetup,.codexSheet,.codexNew,.codexSettingsPage { overflow:auto; font-size:14px; line-height:1.45; gap:10px; overflow-wrap:anywhere; }
.codexSheet,.codexNew,.codexFull .codexSetup,.codexSettingsPage { width:100%; margin:0 auto; max-width:460px; max-height:100%; padding:10px; }
.codexSetup > *,.codexSheet > *,.codexSettingsPage > * { flex-shrink:0; }
.codexSetup > .codexIconButton { align-self:flex-end; }
.codexConnect strong { font-size:17px; }
.codexConnect .codexPC { display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:8px; }
.codexPC.codexButton-disabled small,.codexMuted,.codexDiagnosticMessage { color:#b7bbc3; font-size:12px; }
.codexDiagnosticRow { display:flex; gap:8px; align-items:center; }

/* Layered important paint wins over unlayered Steam theme overrides. Keep
   native Focusable/TextField nodes in the Steam navigation tree. */
@layer codexRemoteControls {
  .codexRoot :is(.codexButton,.codexChatHeader) {
    --cr-bg:#2b2d32; --cr-fg:#f0f1f3; --cr-line:#52565e;
    background:var(--cr-bg) !important; color:var(--cr-fg) !important;
    border:0 !important; border-radius:7px !important;
    box-shadow:inset 0 0 0 1px var(--cr-line) !important;
    text-shadow:none !important; outline:none !important;
    opacity:1 !important; transform:none !important;
  }
  .codexRoot .codexButton-quiet { --cr-bg:#232529; --cr-line:#454950; --cr-fg:#e1e4ea; }
  .codexRoot :is(.codexChatHeader,.codexChatItem,.codexGroup), .codexRoot .codexHost > :first-child {
    --cr-bg:transparent; --cr-line:transparent;
  }
  .codexRoot :is(.codexChatItem-active,.codexQuestionOption-selected) { --cr-bg:#2c3948; --cr-line:#567699; }
  .codexRoot .codexButton-primary { --cr-bg:#b2d6f1; --cr-line:#b2d6f1; --cr-fg:#111c25; }
  .codexRoot .codexButton-danger { --cr-bg:#372527; --cr-line:#77494c; --cr-fg:#ffaaa6; }
  .codexRoot .codexComposer .codexIconButton { border-radius:50% !important; }
  .codexRoot .codexButton-disabled { --cr-bg:#25272b; --cr-line:#383b42; --cr-fg:#959ba5; }
  .codexRoot :is(.codexButton,.codexChatHeader):is(.codexFocus,.gpfocus,:focus) {
    --cr-bg:#293e51; --cr-fg:white;
    box-shadow:inset 0 0 0 2px #90d1ff !important;
  }
  .codexRoot input {
    width:100% !important; min-width:0 !important; height:38px !important;
    padding:0 10px !important; font-size:13px !important; font-style:normal !important;
    background:#24262b !important; color:#fff !important; border:0 !important;
    border-radius:7px !important; box-shadow:inset 0 0 0 1px #626670 !important;
    outline:none !important;
  }
  .codexRoot input:is(:focus,.gpfocus) { box-shadow:inset 0 0 0 2px #90d1ff !important; }
  .codexRoot .codexMessageField input {
    background:transparent !important; box-shadow:none !important; height:32px !important; padding:0 5px !important;
  }
  .codexRoot input::placeholder { color:#bfc3cc !important; font-style:normal !important; opacity:1 !important; }
}
`;

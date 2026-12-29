export const styles = `
.codexRoot {
  isolation:isolate;
  color-scheme:dark;
  background:#000 !important;
  font-family: "Motiva Sans", "Noto Sans", sans-serif !important;
  color: #dbdde1;
  font-size: 12px;
  letter-spacing: 0;
}
/* Scope Decky's native header and gutters to this plugin, even with alwaysRender. */
@layer codexRemoteControls {
  [role="tabpanel"]:has(> div > div > .codexDeckTitle) {
    background:#000 !important;
    box-shadow:0 -24px 0 #000 !important;
  }
  [role="tabpanel"] > div:has(> div > .codexDeckTitle) {
    flex:1 1 0 !important;
    min-height:0;
    padding-bottom:6px !important;
  }
  div:has(> .codexDeckTitle) {
    background:#000 !important;
    flex-shrink:0;
  }
  div:has(> .codexDeckTitle) + div:has(> .codexRoot) {
    flex:1 1 0;
    min-height:0;
    padding-top:6px !important;
  }
  [role="tabpanel"] > div > div:has(> .codexDeckTitle) + div > .codexRoot {
    height:100%;
    min-height:0;
  }
  .codexRoot:not(.codexFull) > div {
    height:100%;
    margin-bottom:0 !important;
  }
  .codexRoot:not(.codexFull) > div > div:has(> :is(.codexQam,.codexSetup)) {
    height:100%;
  }
  .codexRoot:not(.codexFull) .codexSetup {max-height:100%}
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
[role="tabpanel"] > div > div:has(> .codexDeckTitle) + div > .codexRoot .codexQam { height:100%; }
.codexMain { flex:1; position:relative; }
.codexMain > *, .codexChats > * { flex-shrink:0; }
.codexFull { position:absolute; inset:0; padding:41px 0 45px; }
.codexFull .codexQam { height:calc(100vh - 86px); flex-direction:row; gap:0; }
.codexFull .codexSidebar { width:28%; max-width:340px; padding:6px 11px; border-right:1px solid #ffffff21; }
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
.codexChatTitle, .codexTaskTitle { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.codexThreadName,.codexChatHeaderTitle {
  display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2;
  line-height:1.28; overflow:hidden; white-space:normal; overflow-wrap:anywhere; text-align:left;
}
.codexChatItem .codexChatTitle { flex:1; }
.codexChatHeaderTitle,.codexSectionTitle,.codexChatsTop strong { font-size:14px; font-weight:650; }
.codexFull .codexChatHeaderTitle,.codexFull .codexChatsTop strong { font-size:16px; }
.codexChatHeader { min-height:38px; }
.codexRoot .codexTopBar { gap:4px; }
.codexChatRow .codexProject { text-align:left; margin-top:2px; }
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
.codexDetail { position:absolute; inset:0; background:#000; }
.codexDetailTools { position:sticky; top:0; z-index:1; display:flex; align-items:center; background:#282a2d; }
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
.codexTaskTools{display:flex;align-items:center;justify-content:space-between;gap:6px}
.codexTaskTools .codexButton{font-size:12px;min-width:0;min-height:29px;padding:4px 8px}
.codexProject{display:block;color:#aab3be;text-overflow:ellipsis;overflow:hidden;font-size:12px}
.codexRoot .codexResult{max-width:760px;flex:1}
.codexRoot .codexPatch{flex:1;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;max-height:none;min-height:80px}
.codexResult .added{color:#77deac}
.codexResult .removed{color:#ffa59a}
.codexBreak{flex:1;overflow-wrap:anywhere;text-align:left;white-space:normal}
.codexRoot .codexVoice{max-height:58%;border-top:1px solid #444}
.codexRoot .codexPhrases {
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px;
  padding:6px 1px 2px; max-height:40%;
}
.codexFull .codexPhrases {grid-template-columns:repeat(3,minmax(0,1fr))}
.codexFull .codexPhrases:has(.codexButton:nth-child(4):last-child) {grid-template-columns:repeat(2,minmax(0,1fr))}
.codexRoot .codexPhrases .codexButton{
  min-height:35px; padding:4px 6px; text-align:center; font-size:12px; line-height:1.25;
  white-space:normal; overflow-wrap:anywhere;
}
.codexPhrases .codexButton span {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.codexPhrases .codexButton:focus span {-webkit-line-clamp:unset}
.codexRoot .codexVoice {display:grid; grid-template-columns:minmax(0,1fr) auto; gap:7px; padding:7px 0}
.codexVoice > :not(.codexButton) {grid-column:1/-1}
.codexVoice > .codexButton {padding:5px 8px; font-size:12px}
.codexVoice strong {font-size:13px; color:#bcd8ec}
.codexRoot .codexSettingsPage {max-width:510px; gap:7px}
.codexRoot .codexOptions {gap:8px; padding:4px 0}
.codexRoot .codexBack {justify-content:flex-start; font-size:15px; font-weight:650; gap:12px}
.codexPrefLabel {display:flex; align-items:center; gap:8px; font-size:13px; color:#c6d1de; margin:4px 0 0}
.codexRoot .codexRow {justify-content:flex-start;gap:10px; min-height:38px; text-align:left}
.codexRow > span {flex:1}
.codexRow b {font-weight:500; color:#bcd8ec}
.codexRow svg {flex:none}
.codexRow svg:last-child {color:#b4bdcb; font-size:11px}
.codexSwitch {width:30px; border-radius:12px; padding:3px; background:#575b64}
.codexSwitch:before {content:""; display:block; height:12px; width:12px; border-radius:50%; background:white}
.codexSwitch.isOn {background:#83c6fa}
.codexSwitch.isOn:before {margin-left:auto;background:#182c3d}
.codexReplyFields,.codexSegments {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.codexSegments {grid-template-columns:1fr 2.4fr 1fr;gap:4px;background:#101114;padding:3px;border-radius:8px}
.codexOptions .codexSegments {grid-template-columns:repeat(3,minmax(0,1fr))}
.codexRoot .codexSegments .codexButton {padding:5px; font-size:12px; text-align:center}
.codexRoot .codexFileName {flex:1;min-width:0;display:block;text-align:left;overflow-wrap:anywhere}
.codexFileName small {display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#aab4bf;font-size:11px}
.codexDiff {font-size:13px;line-height:1.4;white-space:normal; overflow-wrap:anywhere}
.codexDiff summary {display:flex;align-items:center;gap:6px;padding:7px;background:#222428;cursor:pointer}
.codexDiff summary:before {content:"▸";color:#adc9dd}
.codexDiff details[open] summary:before {content:"▾"}
.codexDiff summary > :last-child {color:#b8c5d6;font-size:11px}
.codexDiff code {display:block;white-space:pre-wrap;tab-size:2;padding:2px 6px;border-left:2px solid transparent;font-size:11px;line-height:1.45}
.codexFull .codexDiff code {font-size:13px}
.codexDiff .hunk {color:#b1d6fd;background:#203044}
.codexDiff .context {color:#c1c6ce}
.codexDiff .added {background:#18352c;border-color:#65c89a}
.codexDiff .removed {background:#40252b;border-color:#eb8c92}
.codexDiff details code {color:#b5c3cf;background:#101214}
.codexDiff summary:focus {outline:2px solid #90d1ff;outline-offset:-2px}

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
  .codexRoot .codexBack,.codexRoot .codexSegments .codexButton {--cr-bg:transparent;--cr-line:transparent}
  .codexRoot .codexSegments .codexChosen {--cr-bg:#33475c;--cr-fg:#e3f3ff;--cr-line:#6589a9}
  .codexRoot .codexRow {--cr-bg:#222428;--cr-line:#383c42}
  .codexRoot .codexPhrases .codexButton-quiet {--cr-bg:transparent;--cr-line:transparent;--cr-fg:#a9d2f3}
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

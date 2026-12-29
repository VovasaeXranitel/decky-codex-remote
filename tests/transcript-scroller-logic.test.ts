import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("transcript is a native Steam navigation focus target", async () => {
  const source = await readFile(new URL("../src/components.tsx", import.meta.url), "utf8");
  const transcript = source.slice(source.indexOf("export const TranscriptScroller"));

  assert.match(transcript, /<Focusable[\s\S]{0,800}focusable=\{true\}/);
});

test("transcript explicitly hands top-boundary focus to the chat selector", async () => {
  const componentSource = await readFile(new URL("../src/components.tsx", import.meta.url), "utf8");
  const quickAccessSource = await readFile(new URL("../src/QuickAccess.tsx", import.meta.url), "utf8");

  assert.match(componentSource, /TranscriptScroller: FC<\{[\s\S]{0,120}onExitTop/);
  assert.match(quickAccessSource, /<TranscriptScroller\b[^<]*onExitTop=\{\(\) => chatHeaderRef\.current\?\.focus\(\)\}/);
});

test("transcript exposes a bottom exit and resets its scroll state per chat", async () => {
  const componentSource = await readFile(new URL("../src/components.tsx", import.meta.url), "utf8");
  const quickAccessSource = await readFile(new URL("../src/QuickAccess.tsx", import.meta.url), "utf8");
  assert.match(componentSource, /onExitBottom\?: \(\) => void/);
  assert.match(quickAccessSource, /markKey\(controller.chatScope, controller.settings.relayEnvironmentId, id\)/);
  assert.match(quickAccessSource, /const activeKey = keyFor\(state.threadId\)/);
  assert.match(quickAccessSource, /<VoicePanel key=\{"voice:"\+activeKey\}/, "voice and history must not share a sibling key");
  assert.match(quickAccessSource, /<TranscriptScroller[\s\S]{0,300}key=\{activeKey\}[\s\S]{0,300}onExitBottom=\{focusResponse\}/);
  assert.match(componentSource, /role="log"[\s\S]{0,50}aria-live="off"/);
});

test("history uses a stable message anchor and disables competing browser anchoring", async () => {
  const componentSource = await readFile(new URL("../src/components.tsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/styles.ts", import.meta.url), "utf8");
  assert.match(componentSource, /data-item-id=\{item.id\}/);
  assert.match(componentSource, /item.dataset.itemId === anchor.id/);
  assert.match(componentSource, /anchor.offset/);
  assert.match(styles, /overflow-anchor: none/);
});

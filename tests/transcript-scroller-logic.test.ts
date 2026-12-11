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
  assert.match(quickAccessSource, /<TranscriptScroller[\s\S]{0,180}onExitTop/);
});

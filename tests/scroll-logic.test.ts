import assert from "node:assert/strict";
import test from "node:test";

import {
  getControllerScrollDelta,
  isNearTranscriptTail,
} from "../src/scroll-logic.ts";
import * as scrollLogic from "../src/scroll-logic.ts";

test("directional input scrolls by a stable message step", () => {
  assert.equal(getControllerScrollDelta("up", 240), -72);
  assert.equal(getControllerScrollDelta("down", 240), 72);
});

test("bumper input scrolls by most of the visible transcript", () => {
  assert.equal(getControllerScrollDelta("page-up", 240), -204);
  assert.equal(getControllerScrollDelta("page-down", 240), 204);
});

test("page scrolling keeps a useful minimum on short containers", () => {
  assert.equal(getControllerScrollDelta("page-down", 60), 72);
});

test("tail following tolerates small layout and streaming changes", () => {
  assert.equal(isNearTranscriptTail(760, 240, 1000), true);
  assert.equal(isNearTranscriptTail(700, 240, 1000), true);
  assert.equal(isNearTranscriptTail(650, 240, 1000), false);
});

test("directional scrolling releases Steam navigation at transcript boundaries", () => {
  const canConsume = (scrollLogic as Record<string, unknown>).canConsumeControllerScroll;

  assert.equal(typeof canConsume, "function");
  const check = canConsume as (intent: "up" | "down", top: number, height: number, total: number) => boolean;
  assert.equal(check("up", 0, 240, 1000), false);
  assert.equal(check("up", 1, 240, 1000), true);
  assert.equal(check("down", 759, 240, 1000), true);
  assert.equal(check("down", 760, 240, 1000), false);
});

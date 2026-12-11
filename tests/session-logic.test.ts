import assert from "node:assert/strict";
import test from "node:test";

import { canSendMessage, getInitialConnectionMode } from "../src/session-logic.ts";

test("remote mode is restored only for a configured remote URL", () => {
  assert.equal(getInitialConnectionMode("wss://codex.example.test"), "remote");
  assert.equal(getInitialConnectionMode(""), "lan");
});

test("message send requires a configured authenticated active chat", () => {
  const ready = {
    hasEndpoint: true,
    hasSecureToken: true,
    reply: "Continue",
    status: "idle" as const,
    threadId: "thread-1",
  };

  assert.equal(canSendMessage(ready), true);
  assert.equal(canSendMessage({ ...ready, hasEndpoint: false }), false);
  assert.equal(canSendMessage({ ...ready, hasSecureToken: false }), false);
  assert.equal(canSendMessage({ ...ready, reply: "  " }), false);
  assert.equal(canSendMessage({ ...ready, status: "disconnected" }), false);
  assert.equal(canSendMessage({ ...ready, threadId: "" }), false);
});

import assert from "node:assert/strict";
import test from "node:test";

import { canSendMessage } from "../src/session-logic.ts";

test("message send requires a configured authenticated active chat", () => {
  const ready = {
    hasComputer: true,
    isAuthorized: true,
    reply: "Continue",
    status: "idle" as const,
    threadId: "thread-1",
  };

  assert.equal(canSendMessage(ready), true);
  assert.equal(canSendMessage({ ...ready, hasComputer: false }), false);
  assert.equal(canSendMessage({ ...ready, isAuthorized: false }), false);
  assert.equal(canSendMessage({ ...ready, reply: "  " }), false);
  assert.equal(canSendMessage({ ...ready, status: "disconnected" }), false);
  assert.equal(canSendMessage({ ...ready, threadId: "" }), false);
});

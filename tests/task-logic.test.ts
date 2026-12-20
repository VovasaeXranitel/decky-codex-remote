import assert from "node:assert/strict";
import test from "node:test";

import type { CodexState, CodexThread } from "../src/model.ts";
import { getTaskTarget } from "../src/task-logic.ts";

const thread = (id: string, status: CodexThread["status"]): CodexThread => ({
  id, title: id, status, active: false, loaded: false,
});
const ready: CodexState = {
  sessionId: "session", status: "idle", threadId: "selected", thread: "Selected chat",
  threads: [], task: "", transcript: [], messages: [],
};

test("background approval wins over selected working and idle chats", () => {
  const target = getTaskTarget({
    ...ready, status: "working",
    threads: [thread("idle", "idle"), thread("approval", "approval"), thread("working", "working")],
  }, true);
  assert.equal(target?.threadId, "approval");
  assert.equal(target?.label, "Needs you");
});

test("pending user input and either approval representation win over working summaries", () => {
  for (const pending of [
    { pendingInput: { id: "question", questions: [] } },
    { approvalText: "Run command?" },
    { approvalRequest: { id: "approval", method: "approve" } },
  ]) {
    const target = getTaskTarget({ ...ready, ...pending, threads: [thread("busy", "working")] }, true);
    assert.equal(target?.threadId, "selected");
    assert.equal(target?.label, "Needs you");
  }
});

test("disconnected suppresses stale targets and pending input", () => {
  const stale = {
    ...ready, pendingInput: { id: "stale", questions: [] },
    threads: [thread("busy", "working"), thread("approval", "approval")],
  };
  assert.equal(getTaskTarget(stale, false), null);
  assert.equal(getTaskTarget({ ...stale, status: "disconnected" }, true), null);
});

test("working wins over done and disconnected summaries are ignored", () => {
  const target = getTaskTarget({
    ...ready, threads: [thread("offline", "disconnected"), thread("busy", "working")],
  }, true);
  assert.equal(target?.threadId, "busy");
  assert.equal(target?.label, "Working");
});

test("selected chat is the fallback and wins equal-priority ties", () => {
  assert.deepEqual(getTaskTarget(ready, true), {
    threadId: "selected", title: "Selected chat", status: "idle", label: "Done",
  });
  assert.equal(getTaskTarget({ ...ready, threads: [thread("other", "idle")] }, true)?.threadId, "selected");
});

test("selected summary approval also wins over working", () => {
  const target = getTaskTarget({
    ...ready, status: "working", threads: [thread("selected", "approval")],
  }, true);
  assert.equal(target?.threadId, "selected");
  assert.equal(target?.label, "Needs you");
});

test("no selected chat can target a connected summary but no chat never claims done", () => {
  const unselected = { ...ready, threadId: "", thread: "Codex" };
  assert.equal(getTaskTarget(unselected, true), null);
  assert.equal(getTaskTarget({ ...unselected, threads: [thread("offline", "disconnected")] }, true), null);
  assert.equal(getTaskTarget({ ...unselected, threads: [thread("approval", "approval")] }, true)?.threadId, "approval");
  assert.equal(getTaskTarget({ ...unselected, threads: [thread("idle", "idle")] }, true)?.label, "Done");
});

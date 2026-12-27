import assert from "node:assert/strict";
import test from "node:test";
import { markKey, unread, firstUnread, projectLabel } from "../src/chat-logic.ts";

test("projects show the shortest distinct suffix across Windows and POSIX paths", () => {
  const paths = ["C:\\code\\app", "/work/app/", "/work/tools"];
  assert.deepEqual(paths.map(path => projectLabel(path, paths)), ["code/app", "work/app", "tools"]);
});

test("pin and reading keys require identity and separate PCs and chats", () => {
  assert.equal(markKey("", "pc", "chat"), "");
  const key = markKey("a", "pc", "chat");
  assert.notEqual(key, markKey("b", "pc", "chat"));
  assert.notEqual(key, markKey("a", "other", "chat"));
  assert.notEqual(key, markKey("a", "pc", "other"));
});

test("only newer timestamps mark a previously read chat", () => {
  assert.equal(unread({}, 42), false);
  assert.equal(unread({seen: 42}, 42), false);
  assert.equal(unread({seen: 42, pinned: true}, 43), true);
});

test("jump only with a known predecessor and an available successor", () => {
  assert.equal(firstUnread(["old", "new"], "old"), "new");
  assert.equal(firstUnread(["old", "new"], "missing"), undefined);
  assert.equal(firstUnread(["old", "new"], "new"), undefined);
});

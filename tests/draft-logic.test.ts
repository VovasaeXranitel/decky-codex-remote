import assert from "node:assert/strict";
import test from "node:test";
import { appendQuickReply, draftKey, DraftStore } from "../src/draft-logic.ts";

test("quick replies preserve the current draft and its whitespace", () => {
  assert.equal(appendQuickReply("", "Continue."), "Continue.");
  assert.equal(appendQuickReply("Done.", "Continue."), "Done. Continue.");
  assert.equal(appendQuickReply("Notes:\n", "Continue."), "Notes:\nContinue.");
});

const memoryStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
};

test("draft keys require and separate identity, PC and chat without delimiter collisions", () => {
  assert.equal(draftKey("", "pc", "chat"), null);
  assert.equal(draftKey("identity", "", "chat"), null);
  assert.equal(draftKey("identity", "pc", ""), null);
  const keys = [draftKey("a", "pc", "chat"), draftKey("b", "pc", "chat"),
    draftKey("a", "pc2", "chat"), draftKey("a", "pc", "chat2"),
    draftKey("a:b", "c", "d"), draftKey("a", "b:c", "d")];
  assert.equal(new Set(keys).size, keys.length);
});

test("drafts restore after a fresh store and remain isolated between chats", () => {
  const storage = memoryStorage();
  const store = new DraftStore(() => storage);
  store.write("chat-a", "First draft");
  store.write("chat-b", "Second draft");
  const restored = new DraftStore(() => storage);
  assert.equal(restored.read("chat-a").text, "First draft");
  assert.equal(restored.read("chat-b").text, "Second draft");
  assert.equal(restored.read("other-account").text, "");
});

test("successful submission removes only the submitted revision, including edit-and-undo", () => {
  const store = new DraftStore(memoryStorage);
  const first = store.write("a", "Same text");
  store.write("a", "Changed");
  const latest = store.write("a", "Same text");
  assert.equal(store.clearSubmitted("a", first.revision), false);
  assert.equal(store.read("a").revision, latest.revision);
  assert.equal(store.clearSubmitted("a", latest.revision), true);
  assert.equal(store.read("a").text, "");
});

test("a delayed acknowledgement clears its own chat, not another chat", () => {
  const storage = memoryStorage();
  const store = new DraftStore(() => storage);
  const submitted = store.write("a", "Submitted");
  store.write("b", "New chat draft");
  assert.equal(store.clearSubmitted("a", submitted.revision), true);
  assert.equal(store.read("b").text, "New chat draft");
  assert.equal(new DraftStore(() => storage).read("a").text, "");
});

test("blocked storage preserves the current in-memory draft and exposes persistence failure", () => {
  const store = new DraftStore(() => { throw new Error("Storage blocked"); });
  assert.equal(store.read("a").text, "");
  assert.equal(store.write("a", "Keep this text").persisted, false);
  assert.equal(store.read("a").text, "Keep this text");
  assert.equal(store.write(null, "No context").text, "");
});

test("corrupt storage does not break rendering and subscribers are scoped", () => {
  const storage = memoryStorage();
  storage.setItem("a", "{invalid json");
  const store = new DraftStore(() => storage);
  assert.equal(store.read("a").text, "");
  let updates = 0;
  const stop = store.subscribe("a", () => { updates++; });
  store.write("b", "Other");
  assert.equal(updates, 0);
  store.write("a", "Saved");
  assert.equal(updates, 1);
  stop();
  store.write("a", "Later");
  assert.equal(updates, 1);
});

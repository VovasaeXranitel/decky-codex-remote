import assert from "node:assert/strict";
import test from "node:test";
import { activityGroups } from "../src/activity-logic.ts";

test("completed commands fold without hiding failures or the unread boundary", () => {
  const items = ["a","b","c","d","e"].map(id => ({
    id, kind: "command" as const, title: "Command", body: "test", status: id === "d" ? "failed" : "completed",
  }));
  assert.deepEqual(activityGroups(items, "b").map(g => g.map(i => i.id)), [["a","b"],["c"],["d"],["e"]]);
});

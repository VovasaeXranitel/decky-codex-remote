import assert from "node:assert/strict";
import test from "node:test";

import { buildInputAnswers } from "../src/input-logic.ts";

const questions = [{ id: "mode", header: "Mode", question: "Choose mode" }, { id: "path", header: "Path", question: "Which path?" }];

test("answers require an explicit nonempty response for every question", () => {
  assert.equal(buildInputAnswers(questions, {}), null);
  assert.equal(buildInputAnswers(questions, { mode: "Fast", path: "  " }), null);
});

test("answers map exact question ids to the App Server response format", () => {
  assert.deepEqual(buildInputAnswers(questions, { mode: " Fast ", path: " /workspace " }), {
    mode: { answers: ["Fast"] }, path: { answers: ["/workspace"] },
  });
});

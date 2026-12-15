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

test("prototype-named question ids require explicit own-property answers", () => {
  for (const id of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    const special = [{ id, header: "Mode", question: "Choose mode" }];
    assert.equal(buildInputAnswers(special, {}), null);
    const values = Object.fromEntries([[id, " explicit "]]);
    const result = buildInputAnswers(special, values)!;
    assert.equal(Object.prototype.hasOwnProperty.call(result, id), true);
    assert.deepEqual(result[id], { answers: ["explicit"] });
    assert.equal(JSON.parse(JSON.stringify(result))[id].answers[0], "explicit");
  }
});

test("inherited and non-string values cannot become submitted answers", () => {
  const q = [{ id: "mode", header: "Mode", question: "Choose mode" }];
  assert.equal(buildInputAnswers(q, Object.create({ mode: "inherited" })), null);
  for (const mode of [null, 4, {}, []]) {
    assert.equal(buildInputAnswers(q, { mode } as unknown as Record<string, string>), null);
  }
});

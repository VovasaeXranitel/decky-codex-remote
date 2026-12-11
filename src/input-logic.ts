import type { InputQuestion } from "./model";

export const buildInputAnswers = (questions: InputQuestion[], values: Record<string, string>) => {
  if (!questions.every((q) => values[q.id]?.trim())) return null;
  return Object.fromEntries(questions.map((q) => [q.id, { answers: [values[q.id].trim()] }]));
};

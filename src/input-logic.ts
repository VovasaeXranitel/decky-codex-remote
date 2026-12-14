import type { InputQuestion } from "./model";

export const inputAnswer = (values: Record<string, string>, id: string): string => {
  const value = Object.prototype.hasOwnProperty.call(values, id) ? values[id] : undefined;
  return typeof value === "string" ? value : "";
};

export const buildInputAnswers = (questions: InputQuestion[], values: Record<string, string>) => {
  const entries = questions.map((q) => [q.id, inputAnswer(values, q.id).trim()] as const);
  if (!entries.every(([, answer]) => answer)) return null;
  return Object.fromEntries(entries.map(([id, answer]) => [id, { answers: [answer] }]));
};

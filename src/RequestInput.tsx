import { t } from "./i18n";
import { TextField } from "@decky/ui";
import { type FC, useState } from "react";

import { CodexButton } from "./components";
import { buildInputAnswers, inputAnswer } from "./input-logic";
import type { PendingInput } from "./model";

export const RequestInput: FC<{
  request: PendingInput;
  onSubmit: (payload: string) => Promise<void>;
}> = ({ request, onSubmit }) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const answers = buildInputAnswers(request.questions, values);
  const setAnswer = (id: string, value: string) => setValues((previous) => ({ ...previous, [id]: value }));

  return (
    <section className="codexQuestions" aria-label={t("Codex questions")}>
      {request.questions.map((question) => (
        <div className="codexQuestion" key={question.id}>
          <div className="codexApprovalTitle">{question.question}</div>
          {question.options?.map((option) => (
            <CodexButton
              key={option.label}
              className={`codexQuestionOption${inputAnswer(values, question.id) === option.label ? " codexQuestionOption-selected" : ""}`}
              title={option.description}
              onClick={() => setAnswer(question.id, option.label)}
            >
              {option.label}
            </CodexButton>
          ))}
          {(!question.options?.length || question.isOther) && (
            <TextField
              label={question.options?.length ? t("Other answer") : question.header || t("Answer")}
              bIsPassword={question.isSecret}
              value={question.options?.some((option) => option.label === inputAnswer(values, question.id)) ? "" : inputAnswer(values, question.id) || ""}
              onChange={(event) => setAnswer(question.id, event.target.value)}
            />
          )}
        </div>
      ))}
      <CodexButton disabled={!answers || sending} variant="primary" onClick={async () => {
        if (!answers || sending) return;
        setSending(true);
        try { await onSubmit(JSON.stringify({ requestId: request.id, answers })); }
        finally { setSending(false); }
      }}>
        {sending ? t("Sending...") : t("Submit answers")}
      </CodexButton>
    </section>
  );
};

import { t } from "./i18n";
import { TextField } from "@decky/ui";
import { type FC, useState, useSyncExternalStore } from "react";

import { CodexButton } from "./components";
import { buildInputAnswers, inputAnswer } from "./input-logic";
import type { PendingInput } from "./model";

// Non-secret answers follow the form across views, only in memory.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
let selection: { key: string; answers: Record<string, string> } | undefined;

export const RequestInput: FC<{
  formKey: string;
  request: PendingInput;
  onSubmit: (payload: string) => Promise<void>;
  onDismiss: () => void;
}> = ({ formKey, request, onSubmit, onDismiss }) => {
  const [local, setLocal] = useState<Record<string, string>>({});
  const shared = useSyncExternalStore(subscribe, () => selection, () => undefined);
  const values = { ...(shared?.key === formKey ? shared.answers : {}), ...local };
  const [sending, setSending] = useState(false);
  const answers = buildInputAnswers(request.questions, values);
  const setAnswer = (id: string, value: string) => {
    if(request.questions.find(q=>q.id===id)?.isSecret)
      return setLocal(previous=>({...previous,[id]:value}));
    selection = {key:formKey,answers:{...(selection?.key===formKey?selection.answers:{}),[id]:value}};
    listeners.forEach(fn=>fn());
  };

  return (
    <section className="codexQuestions" aria-label={t("Codex questions")}>
      {request.questions.map((question) => (
        <div className="codexQuestion" key={question.id}>
          <div className="codexApprovalTitle">{question.question}</div>
          {question.options?.map(option => (
            <CodexButton
              key={option.label}
              className={`codexQuestionOption${inputAnswer(values, question.id) === option.label ? " codexQuestionOption-selected" : ""}`}
              title={option.description}
              onClick={() => setAnswer(question.id,option.label)}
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
      <div className={request.async ? "codexApprovalActions" : "codexQuestion"}>
        {request.async && <CodexButton variant="quiet" disabled={sending} onClick={onDismiss}>{t("Dismiss")}</CodexButton>}
        <CodexButton disabled={!answers || sending} variant="primary" onClick={async () => {
          if (!answers || sending) return;
          setSending(true);
          try { await onSubmit(JSON.stringify({ requestId: request.id, answers })); }
          finally { setSending(false); }
        }}>
          {sending ? t("Sending...") : request.async ? t("Send") : t("Submit answers")}
        </CodexButton>
      </div>
    </section>
  );
};

import { useCallback, useSyncExternalStore } from "react";
import { draftKey, DraftStore } from "./draft-logic";

const drafts = new DraftStore(() => window.localStorage);

export const useChatDraft = (identity: string, computer: string, thread: string) => {
  const key = draftKey(identity, computer, thread);
  const subscribe = useCallback((listener: () => void) => drafts.subscribe(key, listener), [key]);
  const snapshot = useCallback(() => drafts.read(key), [key]);
  const serverSnapshot = useCallback(() => drafts.read(null), []);
  const draft = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const setReply = useCallback((text: string) => { drafts.write(key, text); }, [key]);
  return {
    reply: draft.text,
    draftReady: key !== null,
    draftWarning: draft.persisted ? "" : "Draft could not be saved on this device. Keep this panel open.",
    setReply,
    submission: { key, revision: draft.revision },
    clearSubmitted: drafts.clearSubmitted.bind(drafts),
  };
};

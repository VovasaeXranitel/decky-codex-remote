export const appendQuickReply = (draft: string, phrase: string): string =>
  draft + (draft && !/\s$/.test(draft) ? " " : "") + phrase;

export type Draft = Readonly<{ text: string; revision: string; persisted: boolean }>;
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const emptyDraft: Draft = Object.freeze({ text: "", revision: "", persisted: true });

export const draftKey = (identity: string, computer: string, thread: string): string | null => (
  identity && computer && thread ? `codex-remote:draft:v1:${JSON.stringify([identity, computer, thread])}` : null
);

export class DraftStore {
  private cache = new Map<string, Draft>();
  private listeners = new Map<string, Set<() => void>>();
  private nextRevision = 0;
  private storage: () => StoragePort;

  constructor(storage: () => StoragePort) { this.storage = storage; }

  read(key: string | null): Draft {
    if (!key) return emptyDraft;
    const cached = this.cache.get(key);
    if (cached) return cached;
    let draft = emptyDraft;
    try {
      const raw = this.storage().getItem(key);
      const saved = raw ? JSON.parse(raw) : null;
      if (saved?.version === 1 && typeof saved.text === "string" && typeof saved.revision === "string") {
        draft = { text: saved.text, revision: saved.revision, persisted: true };
      }
    } catch { /* Corrupt or unavailable storage must not break the composer. */ }
    this.cache.set(key, draft);
    return draft;
  }

  write(key: string | null, text: string): Draft {
    if (!key) return emptyDraft;
    const revision = `${Date.now()}:${++this.nextRevision}`;
    let persisted = true;
    try {
      if (text) this.storage().setItem(key, JSON.stringify({ version: 1, text, revision }));
      else this.storage().removeItem(key);
    } catch { persisted = false; }
    const draft = { text, revision, persisted };
    this.cache.set(key, draft);
    for (const listener of this.listeners.get(key) ?? []) listener();
    return draft;
  }

  clearSubmitted(key: string | null, revision: string): boolean {
    if (!key || this.read(key).revision !== revision) return false;
    this.write(key, "");
    return true;
  }

  subscribe(key: string | null, listener: () => void): () => void {
    if (!key) return () => {};
    let listeners = this.listeners.get(key);
    if (!listeners) this.listeners.set(key, listeners = new Set());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.listeners.delete(key);
    };
  }
}

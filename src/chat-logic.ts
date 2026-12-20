export type ChatMark = { pinned?: boolean; seen?: number; lastItem?: string };

export function markKey(scope: string, pc: string, id: string) {
  return scope && pc && id ? "codex-remote:chat:v1:" + JSON.stringify([scope, pc, id]) : "";
}

export function readMark(key: string): ChatMark {
  if (!key) return {};
  try {
    const raw = JSON.parse(window.localStorage.getItem(key) || "{}");
    return {
      pinned: raw.pinned === true,
      seen: typeof raw.seen === "number" ? raw.seen : undefined,
      lastItem: typeof raw.lastItem === "string" ? raw.lastItem : undefined,
    };
  } catch { return {}; }
}

export function unread(mark: ChatMark, updated?: number) {
  return !!mark.seen && !!updated && updated > mark.seen;
}

export function firstUnread(ids: string[], lastItem?: string) {
  const index = lastItem ? ids.lastIndexOf(lastItem) : -1;
  return index < 0 ? undefined : ids[index + 1];
}

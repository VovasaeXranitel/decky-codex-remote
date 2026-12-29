import { useSyncExternalStore } from "react";
import type { Notice } from "./feature-logic";
type Preferences = { notice: Notice; eco: boolean; lang: string; phrases: string[] };
const key = "codex-remote:preferences:v1";
const defaults: Preferences = { notice: "off", eco: false, lang: "", phrases: [] };
let value = defaults;
try {
  const saved = JSON.parse(window.localStorage.getItem(key) || "{}");
  value = { notice: ["all","attention"].includes(saved.notice) ? saved.notice : "off",
    eco: saved.eco === true, lang: ["ru","en"].includes(saved.lang) ? saved.lang : "",
    phrases: Array.isArray(saved.phrases) ? saved.phrases.filter((p: unknown) => typeof p === "string").slice(0,2) : [] };
} catch { /* local storage may be disabled */ }
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => {listeners.delete(fn);}; };
export const preferences = () => value;
export const usePreferences = () => useSyncExternalStore(subscribe, preferences, preferences);
export function save(patch: Partial<Preferences>) {
  value = { ...value, ...patch };
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* session only */ }
  listeners.forEach(fn => fn());
}

const panels = new Set<HTMLElement>();
export function registerPanel(el: HTMLElement) {
  panels.add(el);
  return () => { panels.delete(el); };
}
export function visible() {
  return [...panels].some(el => el.isConnected && el.clientHeight && el.ownerDocument.hasFocus());
}

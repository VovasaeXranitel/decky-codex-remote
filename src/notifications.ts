import { toaster } from "@decky/api";
import { Navigation } from "@decky/ui";
import { getRelay, getActivity, selectThread } from "./api";
import { type Activity, activity, changed } from "./feature-logic";
import { t } from "./i18n";
import { preferences, visible } from "./preferences";
import { CHAT_ROUTE } from "./routes";

export function monitor() {
  let prev: Activity[] = [], context = "", active = true, busy = false;
  const open = async (target: Activity, scope: string) => {
    const info = await getRelay();
    if (!active || !info.authorized || JSON.stringify([info.draftScope, info.selectedPC]) !== scope) return;
    const state = await getActivity();
    if (state.status === "disconnected" || !state.threads.some(x => x.id === target.id)) return;
    if (state.threadId !== target.id && (await selectThread(target.id)).threadId !== target.id) return;
    if (active) { Navigation.Navigate(CHAT_ROUTE); Navigation.CloseSideMenus(); }
  };
  const poll = async () => {
    if (busy) return;
    const { notice, eco } = preferences();
    if (eco || notice === "off") { prev = []; return; }
    busy = true;
    try {
      const relay = await getRelay();
      if (!relay.authorized || !relay.draftScope || !relay.selectedPC) { prev = []; return; }
      const scope = JSON.stringify([relay.draftScope, relay.selectedPC]);
      const state = await getActivity();
      if (!active || state.status === "disconnected") return;
      const next = activity(state);
      const events = changed(context === scope ? prev : [], next, notice);
      prev = next;
      context = scope;
      if (preferences().eco || preferences().notice !== notice) return;
      for (const event of events) {
        if (event.id === state.threadId && visible()) continue;
        const label = event.status === "failed" ? "Task failed" : event.status === "idle" ? "Done" :
          event.status === "question" ? "Question from Codex" : "Needs you";
        toaster.toast({ title: "Codex Remote · " + t(label), body: event.title.slice(0,72),
          playSound: false, duration: 5500, expiration: 300000, onClick: () => { void open(event, scope).catch(() => {}); } });
      }
    } catch { /* Do not notify on transient transport errors. */ }
    finally { busy = false; }
  };
  const timer = window.setInterval(poll, 3500);
  return () => { active = false; window.clearInterval(timer); };
}

import { Navigation } from "@decky/ui";
import { getRelay, relayLogin } from "./api";
import { afterLogin, ownsBrowser } from "./login-logic";
import { CHAT_ROUTE } from "./routes";

let generation = 0;
export function stopLoginWatch() { ++generation; }

// Steam unmounts the originating route when ExternalWeb takes over.
// Only leave the browser if Steam still shows this exact OAuth request.
export function openLogin(url: string, kind: string, compact: boolean) {
  if (!url.startsWith("https://auth.openai.com/oauth/authorize?")) throw new Error("Invalid login destination");
  const id = ++generation;
  const deadline = Date.now() + 620000;
  Navigation.NavigateToExternalWeb(url);
  Navigation.CloseSideMenus();

  const poll = async () => {
    if (id !== generation || Date.now() >= deadline) return;
    const info = await getRelay().catch(() => null);
    if (id !== generation) return;
    const action = info ? afterLogin(info, kind, url) : "wait";
    if (action === "wait") {
      window.setTimeout(poll, 1000);
      return;
    }
    if (action === "obsolete") return;
    const win = window.SteamUIStore?.GetFocusedWindowInstance();
    const history = (win as { History?: {
      location?: Parameters<typeof ownsBrowser>[0];
      replace(path: string, state: { url: string }): void;
    } })?.History;
    if (!win || !history || !ownsBrowser(history.location, url)) return;
    if (action === "controller") {
      const next = await relayLogin("controller").catch(() => null);
      if (id !== generation || !ownsBrowser(history.location, url)) return;
      if (next?.ok && next.authorizationUrl) {
        // Replace rather than stacking a second browser above the first.
        if (!next.authorizationUrl.startsWith("https://auth.openai.com/oauth/authorize?")) return;
        url = next.authorizationUrl;
        kind = "controller";
        history.replace("/externalweb", { url });
        window.setTimeout(poll, 1000);
        return;
      }
    }
    if (compact) {
      win.NavigateBack();
      window.setTimeout(() => {
        if (id === generation) Navigation.OpenQuickAccessMenu(999);
      }, 300);
    } else {
      win.Navigate(CHAT_ROUTE, true, false);
    }
  };
  window.setTimeout(poll, 1000);
}

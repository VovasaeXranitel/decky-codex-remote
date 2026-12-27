import type { RelayInfo } from "./model";

type SteamLocation = { pathname?: string; state?: { url?: string } };

export function ownsBrowser(location: SteamLocation | undefined, url: string) {
  return url.startsWith("https://auth.openai.com/oauth/authorize?") &&
    location?.pathname === "/externalweb" && location.state?.url === url;
}

export function afterLogin(info: RelayInfo, kind: string, url: string) {
  if (info.waitingForBrowser) return info.authorizationUrl === url ? "wait" : "obsolete";
  if (kind === "account" && info.ok && info.loginSucceeded && info.hasAccount && !info.authorized &&
      !info.loginFailed && !info.retryingAccess) return "controller";
  return "return";
}

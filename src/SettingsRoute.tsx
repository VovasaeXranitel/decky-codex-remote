import { Focusable, Navigation } from "@decky/ui";
import { useState, useEffect, type FC } from "react";
import { t } from "./i18n";
import { ConnectPanel } from "./ConnectPanel";
import { CHAT_ROUTE } from "./routes";
import { CodexButton, StatusDot } from "./components";
import { useCodexRemote } from "./useCodexRemote";

const sizeKey = "codex-remote:large-text";
export function useTextSize() {
  const [large, setLarge] = useState(false);
  useEffect(() => {
    const read = () => {
      try { setLarge(window.localStorage.getItem(sizeKey) === "1"); } catch { /* Storage is optional. */ }
    };
    read();
    window.addEventListener(sizeKey, read);
    return () => window.removeEventListener(sizeKey, read);
  }, []);
  return { large, toggle() {
    setLarge(!large);
    try {
      window.localStorage.setItem(sizeKey, large ? "0" : "1");
      window.dispatchEvent(new Event(sizeKey));
    } catch { /* Keep this instance usable. */ }
  }};
}

export const SettingsRoute: FC = () => {
  const c = useCodexRemote();
  const {large, toggle} = useTextSize();
  const [view, setView] = useState<"settings" | "pcs" | "help" | "revoke">("settings");
  const back = () => view === "settings" ? Navigation.NavigateBack() : setView("settings");
  return <div className="codexRoot codexFull">
    <Focusable className="codexSettingsPage" onCancelButton={event => {
      event.preventDefault(); event.stopPropagation(); back();
    }}>
      <CodexButton variant="quiet" onClick={back}>‹ {t("Back")}</CodexButton>
      <strong className="codexSectionTitle">{t("Settings")}</strong>
      <span className="codexMuted">ChatGPT Relay</span>
      {!c.isAuthorized || view === "pcs" ?
        <ConnectPanel manage c={c} onSelect={() => Navigation.Navigate(CHAT_ROUTE)} />
      : view === "revoke" ? <>
        <p>{t("Revoke access? You will need to authorize this Deck again.")}</p>
        <CodexButton onClick={back}>{t("Cancel")}</CodexButton>
        <CodexButton variant="danger" onClick={() => {setView("settings"); void c.runRelayRevoke();}}>{t("Revoke this Deck")}</CodexButton>
      </> : view === "help" ? <>
        <CodexButton onClick={c.runDiagnostics}>{t("Run diagnostics")}</CodexButton>
        {c.diagnostics?.checks.map(check => <div key={check.id} className="codexDiagnosticRow">
          <StatusDot status={check.status === "ok" ? "working" : "approval"} />
          <div>{t(check.label)}<div className="codexMuted">{t(check.message)}</div></div>
        </div>)}
        <CodexButton onClick={c.runConnect}>{t("Reconnect")}</CodexButton>
        <CodexButton onClick={c.runDisconnect}>{t("Disconnect")}</CodexButton>
      </> : <>
        <span className="codexSigned">{t("This Deck is authorized for Remote Control.")}</span>
        <CodexButton onClick={() => setView("pcs")}>{t("Choose a PC")} ›</CodexButton>
        <CodexButton onClick={toggle}>{t("Text size")}: {t(large ? "Large" : "Normal")}</CodexButton>
        <CodexButton onClick={() => setView("help")}>{t("Connection help")} ›</CodexButton>
        <CodexButton variant="quiet" onClick={() => setView("revoke")}>{t("Revoke this Deck")}</CodexButton>
      </>}
      {c.connectionMessage && <span role="status">{t(c.connectionMessage)}</span>}
    </Focusable>
  </div>;
};

import { t } from "./i18n";
import { Navigation, PanelSection, PanelSectionRow, SidebarNavigation, TextField, ToggleField } from "@decky/ui";
import { type FC, useEffect, useState } from "react";
import { FaListAlt, FaNetworkWired, FaStethoscope, FaUser } from "react-icons/fa";

import { CodexButton, StatusDot } from "./components";
import type { CodexRemoteController } from "./useCodexRemote";
import { useCodexRemote } from "./useCodexRemote";

const RelayConnection: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => {
  const [code, setCode] = useState("");
  const [callback, setCallback] = useState("");
  useEffect(() => { if (c.relay?.authorized) c.refreshComputers(); }, [c.relay?.authorized]);
  const waiting = Boolean(c.relay?.waitingForBrowser);
  return <>
    <PanelSectionRow><div className="codexNotice">{t("Experimental ChatGPT Relay. Sign in, authorize this Deck, then pair your PC. Credentials and a software device key are stored on this Deck.")}</div></PanelSectionRow>
    <PanelSectionRow><div className="codexSettingsActions">
      <CodexButton disabled={waiting} variant="quiet" onClick={() => c.runRelayLogin("account")}>{c.relay?.hasAccount ? t("Sign in again") : t("Sign in to ChatGPT")}</CodexButton>
      <CodexButton disabled={waiting || !c.relay?.hasAccount || c.relay?.authorized} variant="primary" onClick={() => c.runRelayLogin("controller")}>{t("Authorize Deck")}</CodexButton>
    </div></PanelSectionRow>
    {waiting && c.relay?.authorizationUrl && <>
      <PanelSectionRow><div className="codexSettingsActions">
        <CodexButton variant="primary" onClick={() => Navigation.NavigateToExternalWeb(c.relay!.authorizationUrl)}>{t("Open login page")}</CodexButton>
        <CodexButton variant="quiet" onClick={c.runRelayCancel}>{t("Cancel login")}</CodexButton>
      </div></PanelSectionRow>
      <PanelSectionRow><code className="codexCode">{c.relay.authorizationUrl}</code></PanelSectionRow>
      <PanelSectionRow><TextField label={t("Callback URL (if localhost cannot open)")} value={callback} onChange={(event) => setCallback(event.target.value)} /></PanelSectionRow>
      <PanelSectionRow><CodexButton disabled={!callback.trim()} variant="quiet" onClick={async () => { await c.runRelayCallback(callback); setCallback(""); }}>{t("Complete login")}</CodexButton></PanelSectionRow>
    </>}
    {c.relay?.authorized && <>
      <PanelSectionRow><div className="codexNotice">{t("On your PC: Settings → Connections → Control this PC → Add. Enter its manual pairing code below.")}</div></PanelSectionRow>
      <PanelSectionRow><TextField bIsPassword label={t("PC pairing code")} value={code} onChange={(event) => setCode(event.target.value)} /></PanelSectionRow>
      <PanelSectionRow><div className="codexSettingsActions">
        <CodexButton disabled={!code.trim()} variant="primary" onClick={async () => { await c.runRelayPair(code); setCode(""); }}>{t("Pair PC")}</CodexButton>
        <CodexButton variant="quiet" onClick={c.refreshComputers}>{t("Refresh PCs")}</CodexButton>
      </div></PanelSectionRow>
      {c.computers.map((pc) => <PanelSectionRow key={pc.id}><CodexButton variant="quiet" className={c.settings.relayEnvironmentId === pc.id ? "codexButton-active" : ""}
        onClick={() => c.persistSettings({ ...c.settings, relayEnvironmentId: pc.id })}>{pc.name} · {pc.online ? t("Online") : t("Offline")}</CodexButton></PanelSectionRow>)}
      <PanelSectionRow><CodexButton variant="quiet" onClick={c.runRelayRevoke}>{t("Revoke this Deck")}</CodexButton></PanelSectionRow>
    </>}
    {c.relay?.message && <PanelSectionRow><div className="codexMuted">{t(c.relay.message)}</div></PanelSectionRow>}
  </>;
};

const ConnectionPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Connection")}>
      <PanelSectionRow><div className="codexEndpoint">ChatGPT Relay</div></PanelSectionRow>
      <RelayConnection controller={c} />
      <PanelSectionRow><ToggleField label={t("Live updates")} checked={c.settings.autoRefresh} onChange={(checked) => c.persistSettings({ ...c.settings, autoRefresh: checked })} /></PanelSectionRow>
      <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton disabled={!c.hasComputer || !c.isAuthorized} variant="primary" onClick={c.runConnect}>{t("Connect")}</CodexButton>
          <CodexButton variant="quiet" onClick={c.runDisconnect}>{t("Disconnect")}</CodexButton>
        </div>
      </PanelSectionRow>
      {c.connectionMessage && <PanelSectionRow><div className="codexMuted">{t(c.connectionMessage)}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const AccountPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Account")}>
      <PanelSectionRow><div className="codexNotice">{c.relay?.hasAccount ? t("Signed in to ChatGPT on this Deck. Manage Relay authorization under Connection.") : t("Open Connection to sign in to ChatGPT on this Deck.")}</div></PanelSectionRow>
      <PanelSectionRow><div className="codexMuted">{c.relay?.authorized ? t("This Deck is authorized for Remote Control.") : t("This Deck needs Remote Control authorization.")}</div></PanelSectionRow>
    </PanelSection>
  </div>
);

const DiagnosticsPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Diagnostics")}>
      <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton variant="quiet" onClick={c.runConnect}>{t("Test connection")}</CodexButton>
          <CodexButton variant="primary" onClick={c.runDiagnostics}>{t("Run diagnostics")}</CodexButton>
        </div>
      </PanelSectionRow>
      {c.diagnostics && (
        <PanelSectionRow>
          <div className="codexDiagnosticList">
            {c.diagnostics.checks.map((check) => (
              <div className="codexDiagnosticRow" key={check.id}>
                <StatusDot status={check.status === "ok" ? "working" : check.status === t("failed") ? "disconnected" : check.status === "warning" ? "approval" : "idle"} />
                <div><div className="codexDiagnosticLabel">{t(check.label)}</div><div className="codexDiagnosticMessage">{t(check.message)}</div></div>
              </div>
            ))}
          </div>
        </PanelSectionRow>
      )}
      {c.connectionMessage && <PanelSectionRow><div className="codexMuted">{t(c.connectionMessage)}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const ActivityPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Activity")}>
      <PanelSectionRow><StatusDot status={c.state.status} withLabel /></PanelSectionRow>
      <PanelSectionRow>
        <div className="codexActivityList">
          {c.connectionMessage && <div className="codexActivityItem">{t("Connection")}: {t(c.connectionMessage)}</div>}
          {c.relay?.message && <div className="codexActivityItem">Relay: {t(c.relay.message)}</div>}
          {c.actionMessage && <div className="codexActivityItem">{t("Action")}: {t(c.actionMessage)}</div>}
          {c.state.messages.map((message, index) => <div className="codexActivityItem" key={`${message}-${index}`}>{message}</div>)}
        </div>
      </PanelSectionRow>
    </PanelSection>
  </div>
);

export const SettingsRoute: FC = () => {
  const controller = useCodexRemote();
  return (
    <div className="codexSettingsRoot">
      <SidebarNavigation
        title="Codex Remote"
        pages={[
          { title: t("Connection"), icon: <FaNetworkWired />, route: "/codex-remote/settings/connection", content: <ConnectionPage controller={controller} /> },
          { title: t("Account"), icon: <FaUser />, route: "/codex-remote/settings/account", content: <AccountPage controller={controller} /> },
          { title: t("Diagnostics"), icon: <FaStethoscope />, route: "/codex-remote/settings/diagnostics", content: <DiagnosticsPage controller={controller} /> },
          { title: t("Activity"), icon: <FaListAlt />, route: "/codex-remote/settings/activity", content: <ActivityPage controller={controller} /> },
        ]}
      />
    </div>
  );
};

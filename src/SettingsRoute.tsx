import { t } from "./i18n";
import { Navigation, PanelSection, PanelSectionRow, SidebarNavigation, ToggleField } from "@decky/ui";
import type { FC } from "react";
import { ConnectPanel } from "./ConnectPanel";
import { CHAT_ROUTE } from "./routes";
import { FaListAlt, FaNetworkWired, FaStethoscope, FaUser } from "react-icons/fa";

import { CodexButton, StatusDot } from "./components";
import type { CodexRemoteController } from "./useCodexRemote";
import { useCodexRemote } from "./useCodexRemote";


const ConnectionPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Connection")}>
      <PanelSectionRow><div className="codexEndpoint">ChatGPT Relay</div></PanelSectionRow>
      <PanelSectionRow><ConnectPanel manage c={c} onSelect={() => Navigation.Navigate(CHAT_ROUTE)} /></PanelSectionRow>
      <PanelSectionRow><ToggleField label={t("Live updates")} checked={c.settings.autoRefresh} onChange={(checked) => c.persistSettings({ ...c.settings, autoRefresh: checked })} /></PanelSectionRow>
      {c.hasComputer && c.isAuthorized && <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton variant="quiet" onClick={c.runDisconnect}>{t("Disconnect")}</CodexButton>
        </div>
      </PanelSectionRow>}
      {c.connectionMessage && <PanelSectionRow><div className="codexMuted">{t(c.connectionMessage)}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const AccountPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title={t("Account")}>
      <PanelSectionRow><div className="codexNotice">{c.relay?.hasAccount ? t("Signed in to ChatGPT on this Deck. Manage Relay authorization under Connection.") : t("Open Connection to sign in to ChatGPT on this Deck.")}</div></PanelSectionRow>
      <PanelSectionRow><div className="codexMuted">{c.relay?.authorized ? t("This Deck is authorized for Remote Control.") : t("This Deck needs Remote Control authorization.")}</div></PanelSectionRow>
      {c.relay?.hasAccount && !c.relay.waitingForBrowser && <PanelSectionRow>
        <CodexButton onClick={() => Navigation.Navigate("/codex-remote/settings/connection")}>{t("Connection")}</CodexButton>
      </PanelSectionRow>}
      {c.relay?.authorized && <PanelSectionRow><CodexButton variant="quiet" onClick={c.runRelayRevoke}>{t("Revoke this Deck")}</CodexButton></PanelSectionRow>}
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

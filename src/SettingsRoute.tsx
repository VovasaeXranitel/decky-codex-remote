import { Focusable, PanelSection, PanelSectionRow, SidebarNavigation, TextField, ToggleField } from "@decky/ui";
import type { FC } from "react";
import { FaListAlt, FaNetworkWired, FaStethoscope, FaUser } from "react-icons/fa";

import { CodexButton, StatusDot } from "./components";
import type { CodexRemoteController } from "./useCodexRemote";
import { useCodexRemote } from "./useCodexRemote";

const ConnectionPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title="Connection">
      <PanelSectionRow><div className="codexEndpoint">{c.endpoint}</div></PanelSectionRow>
      <PanelSectionRow>
        <div className="codexMode">
          <CodexButton className={c.connectionMode === "lan" ? "codexButton-active" : ""} variant="quiet" onClick={() => c.setConnectionMode("lan")}>LAN</CodexButton>
          <CodexButton className={c.connectionMode === "remote" ? "codexButton-active" : ""} variant="quiet" onClick={() => c.setConnectionMode("remote")}>Remote URL</CodexButton>
        </div>
      </PanelSectionRow>
      {c.connectionMode === "remote" ? (
        <PanelSectionRow>
          <TextField label="Server URL" value={c.settings.serverUrl} onChange={(event) => c.persistSettings({ ...c.settings, serverUrl: event.target.value })} />
        </PanelSectionRow>
      ) : (
        <>
          <PanelSectionRow><TextField label="Host" value={c.settings.host} onChange={(event) => c.persistSettings({ ...c.settings, host: event.target.value })} /></PanelSectionRow>
          <PanelSectionRow><TextField label="Port" value={c.settings.port} onChange={(event) => c.persistSettings({ ...c.settings, port: event.target.value })} /></PanelSectionRow>
          <PanelSectionRow><div className="codexSettingsActions"><CodexButton variant="quiet" onClick={c.runScanLan}>Scan LAN</CodexButton></div></PanelSectionRow>
        </>
      )}
      <PanelSectionRow><TextField bIsPassword label="Token" value={c.settings.token} onChange={(event) => c.persistSettings({ ...c.settings, token: event.target.value })} /></PanelSectionRow>
      {!c.hasSecureToken && <PanelSectionRow><div className="codexNotice">The Codex App Server token is required before connecting.</div></PanelSectionRow>}
      {c.devices.length > 0 && (
        <PanelSectionRow>
          <div className="codexDeviceList">
            {c.devices.map((device) => <CodexButton key={`${device.host}:${device.port}`} variant="quiet" onClick={() => c.selectDevice(device)}>{device.label}</CodexButton>)}
          </div>
        </PanelSectionRow>
      )}
      <PanelSectionRow><ToggleField label="Use VPN proxy" checked={c.settings.proxyEnabled} onChange={(checked) => c.persistSettings({ ...c.settings, proxyEnabled: checked })} /></PanelSectionRow>
      {c.settings.proxyEnabled && (
        <>
          <PanelSectionRow><TextField label="Proxy host" value={c.settings.proxyHost} onChange={(event) => c.persistSettings({ ...c.settings, proxyHost: event.target.value })} /></PanelSectionRow>
          <PanelSectionRow><TextField label="Proxy port" value={c.settings.proxyPort} onChange={(event) => c.persistSettings({ ...c.settings, proxyPort: event.target.value })} /></PanelSectionRow>
        </>
      )}
      <PanelSectionRow><ToggleField label="Live updates" checked={c.settings.autoRefresh} onChange={(checked) => c.persistSettings({ ...c.settings, autoRefresh: checked })} /></PanelSectionRow>
      <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton disabled={!c.hasEndpoint || !c.hasSecureToken} variant="primary" onClick={c.runConnect}>Connect</CodexButton>
          <CodexButton variant="quiet" onClick={c.runDisconnect}>Disconnect</CodexButton>
        </div>
      </PanelSectionRow>
      {c.connectionMessage && <PanelSectionRow><div className="codexMuted">{c.connectionMessage}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const AccountPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title="Account">
      <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton disabled={!c.hasEndpoint || !c.hasSecureToken} variant="quiet" onClick={c.runGetAccount}>Check account</CodexButton>
          <CodexButton disabled={!c.hasEndpoint || !c.hasSecureToken} variant="primary" onClick={c.runChatGptLogin}>ChatGPT login</CodexButton>
        </div>
      </PanelSectionRow>
      {c.accountInfo?.account && (
        <PanelSectionRow>
          <div>
            <div className="codexSectionTitle">{c.accountInfo.account.email || c.accountInfo.account.type}</div>
            <div className="codexMuted">{c.accountInfo.account.planType || "Signed in"}</div>
          </div>
        </PanelSectionRow>
      )}
      {c.login?.verificationUrl && c.login.userCode && (
        <PanelSectionRow>
          <div className="codexNotice">
            Open the verification URL and enter the code.
            <code className="codexCode">{c.login.verificationUrl}</code>
            <code className="codexCode">{c.login.userCode}</code>
          </div>
        </PanelSectionRow>
      )}
      {c.accountMessage && <PanelSectionRow><div className="codexMuted">{c.accountMessage}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const DiagnosticsPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title="Diagnostics">
      <PanelSectionRow>
        <div className="codexSettingsActions">
          <CodexButton variant="quiet" onClick={c.runConnectionTest}>Test server</CodexButton>
          <CodexButton variant="primary" onClick={c.runDiagnostics}>Run diagnostics</CodexButton>
        </div>
      </PanelSectionRow>
      {c.diagnostics && (
        <PanelSectionRow>
          <div className="codexDiagnosticList">
            {c.diagnostics.checks.map((check) => (
              <div className="codexDiagnosticRow" key={check.id}>
                <StatusDot status={check.status === "ok" ? "working" : check.status === "failed" ? "disconnected" : check.status === "warning" ? "approval" : "idle"} />
                <div><div className="codexDiagnosticLabel">{check.label}</div><div className="codexDiagnosticMessage">{check.message}</div></div>
              </div>
            ))}
          </div>
        </PanelSectionRow>
      )}
      {c.connectionMessage && <PanelSectionRow><div className="codexMuted">{c.connectionMessage}</div></PanelSectionRow>}
    </PanelSection>
  </div>
);

const ActivityPage: FC<{ controller: CodexRemoteController }> = ({ controller: c }) => (
  <div className="codexSettingsPage">
    <PanelSection title="Activity">
      <PanelSectionRow><StatusDot status={c.state.status} withLabel /></PanelSectionRow>
      <PanelSectionRow>
        <div className="codexActivityList">
          {c.connectionMessage && <div className="codexActivityItem">Connection: {c.connectionMessage}</div>}
          {c.accountMessage && <div className="codexActivityItem">Account: {c.accountMessage}</div>}
          {c.actionMessage && <div className="codexActivityItem">Action: {c.actionMessage}</div>}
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
          { title: "Connection", icon: <FaNetworkWired />, route: "/codex-remote/settings/connection", content: <ConnectionPage controller={controller} /> },
          { title: "Account", icon: <FaUser />, route: "/codex-remote/settings/account", content: <AccountPage controller={controller} /> },
          { title: "Diagnostics", icon: <FaStethoscope />, route: "/codex-remote/settings/diagnostics", content: <DiagnosticsPage controller={controller} /> },
          { title: "Activity", icon: <FaListAlt />, route: "/codex-remote/settings/activity", content: <ActivityPage controller={controller} /> },
        ]}
      />
    </div>
  );
};

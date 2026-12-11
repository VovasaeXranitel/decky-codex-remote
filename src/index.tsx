import { definePlugin, routerHook, toaster } from "@decky/api";
import { FaTerminal } from "react-icons/fa";

import { QuickAccess } from "./QuickAccess";
import { SETTINGS_ROUTE } from "./routes";
import { SettingsRoute } from "./SettingsRoute";
import { styles } from "./styles";

const StyledQuickAccess = () => (
  <div className="codexRoot">
    <style>{styles}</style>
    <QuickAccess />
  </div>
);

const StyledSettingsRoute = () => (
  <>
    <style>{styles}</style>
    <SettingsRoute />
  </>
);

export default definePlugin(() => {
  routerHook.addRoute(SETTINGS_ROUTE, StyledSettingsRoute);

  toaster.toast({
    title: "Codex Remote",
    body: "Ready.",
  });

  return {
    name: "Codex Remote",
    titleView: <div>Codex</div>,
    content: <StyledQuickAccess />,
    icon: <FaTerminal />,
    alwaysRender: true,
    onDismount: () => routerHook.removeRoute(SETTINGS_ROUTE),
  };
});

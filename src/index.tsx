import { definePlugin, routerHook } from "@decky/api";
import { FaTerminal } from "react-icons/fa";

import { QuickAccess } from "./QuickAccess";
import { CHAT_ROUTE, SETTINGS_ROUTE } from "./routes";
import { SettingsRoute } from "./SettingsRoute";
import { styles } from "./styles";
import { stopLoginWatch } from "./login";
import { monitor } from "./notifications";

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
  const stop = typeof window.setInterval === "function" ? monitor() : () => {};
  routerHook.addRoute(CHAT_ROUTE, () => (
    <div className="codexRoot codexFull"><style>{styles}</style><QuickAccess full /></div>
  ));
  routerHook.addRoute(SETTINGS_ROUTE, StyledSettingsRoute);

  return {
    name: "Codex Remote",
    titleView: <div className="codexDeckTitle">Codex</div>,
    content: <StyledQuickAccess />,
    icon: <FaTerminal />,
    alwaysRender: true,
    onDismount: () => {
      stop();
      stopLoginWatch();
      routerHook.removeRoute(CHAT_ROUTE);
      routerHook.removeRoute(SETTINGS_ROUTE);
    },
  };
});

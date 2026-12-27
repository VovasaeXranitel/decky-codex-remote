import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

for (const version of [3, 1]) {
  test(`packaged frontend boots and renders with Decky API ${version}`, async () => {
    const routes = new Map();
    const connects = [];
    const messages = [];
    const api = {
      _version: version,
      callable: () => async () => { throw new Error("SSR must not call the backend"); },
      routerHook: { addRoute: (path, component) => routes.set(path, component), removeRoute: (path) => routes.delete(path) },
      toaster: { toast: (message) => messages.push(message) },
    };
    globalThis.SP_REACT = React;
    globalThis.SP_JSX = jsx;
    const container = ({ children }) => React.createElement("div", null, children);
    globalThis.DFL = {
      Focusable: container, PanelSection: container, PanelSectionRow: container,
      TextField: ({ label }) => React.createElement("label", null, label),
      ToggleField: ({ label }) => React.createElement("label", null, label),
      SidebarNavigation: ({ pages }) => React.createElement("div", null, pages.map((p) => React.createElement("section", { key: p.route }, p.content))),
      Navigation: {}, GamepadButton: {},
    };
    globalThis.window = {
      __DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit: {
        connect: (requested, name) => {
          connects.push(requested);
          assert.equal(name, "Codex Remote");
          if (requested !== version) throw new Error("Unsupported API version");
          return api;
        },
      },
    };
    const warning = console.warn;
    console.warn = () => {};
    let loaded;
    globalThis.document = { documentElement: { lang: version === 3 ? "ru-RU" : "en-US" } };
    try { loaded = await import(new URL(`../dist/index.js?decky=${version}`, import.meta.url)); }
    finally { console.warn = warning; delete globalThis.document; }
    const plugin = loaded.default();
    assert.equal(plugin.name, "Codex Remote");
    assert.deepEqual(connects, version === 3 ? [3] : [3, 1]);
    assert.equal(messages.length, 0, "plugin startup must remain quiet");
    const panel = renderToStaticMarkup(plugin.content);
    assert.match(panel, /class="codexSetup"/);
    assert.doesNotMatch(panel, /class="codexComposer"/);
    const settings = routes.get("/codex-remote/settings");
    assert.ok(settings);
    const html = renderToStaticMarkup(React.createElement(settings));
    assert.match(html, /ChatGPT Relay/);
    assert.match(html, version === 3 ? /Загрузка…/ : /Loading\.\.\./);
    assert.doesNotMatch(html, /Scan LAN|Remote URL|Use VPN proxy/);
    plugin.onDismount();
    assert.equal(routes.size, 0);
  });
}

test("emitted frontend only contains the reviewed runtime dependency packages", async () => {
  const map = JSON.parse(await readFile(new URL("../dist/index.js.map", import.meta.url), "utf8"));
  const packages = new Set(map.sources.filter(s => s.includes("node_modules/")).map(s => {
    const parts = s.split("node_modules/").at(-1).split("/");
    return parts[0].startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
  }));
  assert.deepEqual([...packages].sort(), ["@decky/api", "react-icons"]);
});

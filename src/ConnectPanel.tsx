import { TextField } from "@decky/ui";
import { useEffect, useRef, useState } from "react";
import { FaDesktop, FaPlus, FaRedoAlt } from "react-icons/fa";
import { CodexButton } from "./components";
import { t } from "./i18n";
import { openLogin, stopLoginWatch } from "./login";
import type { CodexRemoteController } from "./useCodexRemote";

type Props = { c: CodexRemoteController; onSelect: () => void; manage?: boolean; compact?: boolean };

export function ConnectPanel({ c, onSelect, manage, compact }: Props) {
  const { relay } = c;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [adding, setAdding] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [manual, setManual] = useState(false);
  const [callback, setCallback] = useState("");
  const [help, setHelp] = useState(false);
  const locked = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const waiting = relay?.waitingForBrowser;
  const authorized = relay?.authorized && !waiting;
  const pairing = adding || (loaded && !c.computers.length);

  const run = async (operation: () => Promise<void>, failure: string) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try { await operation(); }
    catch { setError(failure); }
    finally { locked.current = false; setBusy(false); }
  };
  const login = (kind: "account" | "controller") => run(async () => {
    const result = await c.runRelayLogin(kind);
    if (!result?.ok || !result.authorizationUrl) throw new Error();
    openLogin(result.authorizationUrl, kind, !!compact);
  }, "Could not open sign-in. Try again.");

  const refresh = () => run(async () => {
    if (!await c.refreshComputers()) throw new Error();
    setLoaded(true);
  }, "Unable to list paired computers.");
  useEffect(() => {
    if (authorized) void refresh();
    else { setLoaded(false); setAdding(false); setCode(""); }
  }, [authorized, relay?.draftScope]);
  useEffect(() => {
    setHelp(false);
    setManual(false);
    setCallback("");
  }, [relay?.authorizationUrl]);

  useEffect(() => {
    if (!authorized || !loaded || adding || busy || error) return;
    const timer = window.setTimeout(() => {
      if (root.current?.clientHeight && root.current.ownerDocument.hasFocus()) void refresh();
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [authorized, loaded, adding, busy, error, c.computers]);

  const stage = !relay || !c.settingsReady ? "loading" : waiting ? "browser" :
    !relay.hasAccount ? "account" : !authorized ? "controller" : pairing ? "pair" : "pick";
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const el = root.current;
      if (!el?.clientHeight || !el.ownerDocument.hasFocus() || el.contains(el.ownerDocument.activeElement)) return;
      el.querySelector<HTMLElement>('input, [role="button"][aria-disabled="false"]')?.focus();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [stage, loaded]);

  return <div ref={root} className="codexConnect">
    {stage === "loading" ? <span>{c.connectionMessage ? t(c.connectionMessage) : t("Loading...")}</span>
    : stage === "browser" ? <>
      <strong>{relay?.loginKind === "controller" ? t("Confirm remote control") : t("Sign in to ChatGPT")}</strong>
      <span>{t("Finish in the browser, then return to Codex.")}</span>
      {!help ? <CodexButton onClick={() => setHelp(true)}>{t("Trouble signing in?")}</CodexButton> : <>
      <CodexButton disabled={busy || !relay?.authorizationUrl} onClick={() => void run(async () => openLogin(relay!.authorizationUrl, relay?.loginKind ?? "account", !!compact), "Could not open sign-in. Try again.")}>{t("Open login page")}</CodexButton>
      {manual ? <>
        <TextField bIsPassword label={t("Callback URL")} value={callback} onChange={e => setCallback(e.target.value)} />
        <CodexButton disabled={busy || !callback.trim()} onClick={() => void run(async () => {
          if (!(await c.runRelayCallback(callback.trim()))?.ok) throw new Error();
          setCallback("");
        }, "Invalid callback. Check the URL.")}>{t("Complete login")}</CodexButton>
      </> : <CodexButton variant="quiet" onClick={() => setManual(true)}>{t("Enter callback URL")}</CodexButton>}
      </>}
      <CodexButton variant="quiet" disabled={busy} onClick={() => {
        stopLoginWatch();
        void run(async () => { await c.runRelayCancel(); }, "Could not cancel sign-in.");
      }}>{t("Cancel login")}</CodexButton>
    </> : stage === "account" || stage === "controller" ? <>
      <strong>{stage === "account" ? "Codex" : t("Confirm remote control")}</strong>
      <span>{relay?.retryingAccess ? t(relay.message) : stage === "account" ?
        t("Use the same ChatGPT account as on your PC.") : t("Signed in. Allow this Deck to access your Codex chats.")}</span>
      <CodexButton variant="primary" disabled={busy} onClick={() => void login(stage)}>
        {stage === "account" ? t("Sign in to ChatGPT") : t("Authorize Deck")}
      </CodexButton>
      {stage === "controller" && (manage || error || relay?.retryingAccess || relay?.loginFailed) && <CodexButton variant="quiet" disabled={busy} onClick={() => void login("account")}>{t("Sign in again")}</CodexButton>}
    </> : <>
      <span className="codexSigned">{t("Signed in")}</span>
      <strong>{pairing ? t("Pair PC") : t("Choose a PC")}</strong>
      {pairing ? <>
        <span>{t("On your PC: Settings → Connections → Control this PC → Add. Enter its manual pairing code below.")}</span>
        <TextField bIsPassword label={t("PC pairing code")} value={code} onChange={e => setCode(e.target.value)} />
        <CodexButton disabled={busy || !code.trim()} variant="primary" onClick={() => void run(async () => {
          if (!await c.runRelayPair(code.trim())) throw new Error();
          setCode(""); setAdding(false); setLoaded(true);
        }, "Could not pair. Check the code or refresh the list.")}>{t("Pair PC")}</CodexButton>
        {adding && <CodexButton variant="quiet" onClick={() => { setAdding(false); setCode(""); }}>{t("Back")}</CodexButton>}
      </> : <>
        {loaded && c.computers.map(pc => <CodexButton className="codexPC" key={pc.id}
          disabled={busy || !pc.online} onClick={() => void run(async () => {
            if (!await c.selectPC(pc.id)) throw new Error();
            onSelect();
          }, "Could not connect. Refresh the PC list.")}>
          <FaDesktop /><span>{pc.name}</span><small>{pc.online ? t("Online") : t("Offline")}</small>
        </CodexButton>)}
        {loaded && <CodexButton variant="quiet" disabled={busy} onClick={() => setAdding(true)}><FaPlus />{t("Add PC")}</CodexButton>}
      </>}
      {(error || pairing || !c.computers.some(pc => pc.online)) && <CodexButton variant="quiet" disabled={busy} onClick={() => void refresh()}><FaRedoAlt />{t("Refresh PCs")}</CodexButton>}
      {(manage || error) && <CodexButton variant="quiet" disabled={busy} onClick={() => void login("account")}>{t("Sign in again")}</CodexButton>}
    </>}
    {busy && <span role="status">{t("Loading...")}</span>}
    {(error || (relay?.loginFailed && !waiting)) && <span role="alert" className="codexInlineError">{t(error || "Sign-in failed. Try again.")}</span>}
  </div>;
}

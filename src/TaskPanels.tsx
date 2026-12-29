import { useEffect, useRef, useState } from "react";
import { Focusable, GamepadButton, TextField } from "@decky/ui";
import { FaArrowLeft, FaBatteryHalf, FaBell, FaCheck, FaChevronRight, FaMicrophone, FaTimes } from "react-icons/fa";
import { itemDetail, listModels, voice, taskResult } from "./api";
import { CodexButton, FileName, FilePatch } from "./components";
import { russian, t } from "./i18n";
import type { CodexState, ModelChoice, Options, TurnResult } from "./model";
import { save, usePreferences } from "./preferences";

export function Personalization({ back }: { back: () => void }) {
  const pref = usePreferences();
  const [values, edit] = useState([pref.phrases[0] || "", pref.phrases[1] || ""]);
  return <>
    <strong className="codexPrefLabel"><FaBell/>{t("Notifications")}</strong>
    <Focusable className="codexSegments" flow-children="horizontal">
      {(["off","attention","all"] as const).map((value,i) =>
        <CodexButton key={value} className={pref.notice===value ? "codexChosen" : ""}
          title={t(["Off","Questions and approvals","All task events"][i])} onClick={() => save({notice:value})}>
          {t(["Off","Questions and approvals","All"][i])}{pref.notice === value && <FaCheck/>}
        </CodexButton>)}
    </Focusable>
    <CodexButton className="codexRow" title={t("Battery saver")+": "+t(pref.eco ? "On" : "Off")} onClick={() => save({eco:!pref.eco})}>
      <FaBatteryHalf/><span>{t("Battery saver")}</span><i className={"codexSwitch"+(pref.eco?" isOn":"")} />
    </CodexButton>
    {pref.eco && <small>{t("Background notifications paused")}</small>}
    <CodexButton className="codexRow" onClick={() => save({lang: language(pref.lang)==="en" ? "ru" : "en"})}>
      <FaMicrophone/><span>{t("Dictation")}</span><b>{language(pref.lang) === "ru" ? "Русский" : "English"}</b><FaChevronRight/>
    </CodexButton>
    <strong className="codexPrefLabel">{t("My replies")}</strong>
    <Focusable className="codexReplyFields" flow-children="horizontal">
      {values.map((text,i) => <TextField key={i} value={text} placeholder={t("Quick reply") + " " + (i+1)}
        onChange={event => edit(values.map((v,j) => i===j ? event.target.value.slice(0,80) : v))} />)}
    </Focusable>
    <CodexButton variant="primary" onClick={() => {save({phrases:values.map(x=>x.trim()).filter(Boolean)});back();}}>
      {t("Save replies")}
    </CodexButton>
  </>;
}

function language(lang: string) { return lang || (russian ? "ru" : "en"); }

export function VoicePanel({ close }: {close:(text?: string)=>void}) {
  const lang = language(usePreferences().lang);
  const [phase,set] = useState("Loading...");
  const [elapsed,seconds] = useState(0);
  const token = useRef(crypto.randomUUID());
  const alive = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const id = token.current;
  const cancel = () => { alive.current = false; void voice("cancel",lang,id).catch(()=>{});close(); };
  useEffect(()=>{
    alive.current = true;
    const frame = panel.current?.ownerDocument.defaultView;
    const stop = () => cancel();
    frame?.addEventListener("blur",stop);
    void voice("status",lang,id).then(value=>{if(alive.current)set(value);},()=>set("error"));
    return ()=>{frame?.removeEventListener("blur",stop);alive.current=false;void voice("cancel",lang,id).catch(()=>{});};
  },[]);
  useEffect(()=>{
    const timer = window.setTimeout(()=>panel.current?.querySelector<HTMLElement>(".codexButton")?.focus(),90);
    const interval = phase==="record" ? window.setInterval(()=>seconds(e=>e+1),1000) : 0;
    return ()=>{window.clearTimeout(timer);window.clearInterval(interval);};
  },[phase]);
  const run = async (action: string) => {
    try {
      set(action === "finish" ? "decode" : action);
      if(action==="record")seconds(0);
      const text = await voice(action,lang,id);
      if(!alive.current || action==="finish")return;
      if(action==="install")set("ready");
      else if(text)close(text);
      else set("empty");
    } catch { if(alive.current)set("error"); }
  };
  return <Focusable className="codexSheet codexVoice" ref={panel} onCancelButton={e=>{e.preventDefault();e.stopPropagation();cancel();}}>
    <strong><FaMicrophone/> {t("Dictation")} · {lang.toUpperCase()}</strong>
    {phase==="missing" && <CodexButton onClick={()=>void run("install")}>{t("Download offline speech pack")} (~60 MB)</CodexButton>}
    {phase==="install" && <span>{t("Downloading speech pack...")}</span>}
    {phase==="error" && <span>{t("Speech input unavailable. Check network and microphone.")}</span>}
    {phase==="empty" && <span>{t("No speech detected")}</span>}
    {["ready","empty"].includes(phase) && <CodexButton onClick={()=>void run("record")}>{t("Start recording")} · 20 {t("sec")}</CodexButton>}
    {phase==="record" && elapsed<20 && <CodexButton variant="primary" onClick={()=>void run("finish")}>{t("Finish recording")} · {elapsed}s</CodexButton>}
    {(phase==="decode" || phase==="record" && elapsed>=20) && <span>{t("Transcribing locally...")}</span>}
    <CodexButton onClick={cancel}><FaTimes/> {t("Cancel")}</CodexButton>
  </Focusable>
}

export function OptionsPanel({session, value, change, back}: {
  session:string;value?:Options;change:(o?:Options)=>void;back:()=>void
}) {
  const [models,set] = useState<ModelChoice[]>();
  const [view,page] = useState("main");
  const model = models?.find(row=>row.model===value?.model);
  useEffect(()=>{let active=true;void listModels(session).then(m=>{if(active)set(m)},()=>{if(active)set([])});return ()=>{active=false;};},[session]);
  const choose = (next?:Options) => { change(next); page("main"); };
  const exit = () => view==="main"?back():page("main");
  return <Focusable className="codexSheet codexOptions" onCancelButton={e=>{e.preventDefault();e.stopPropagation();exit()}}>
    <CodexButton className="codexBack" onClick={exit}><FaArrowLeft/> {t("Task options")}</CodexButton>
    {!models ? t("Loading...") : !models.length ? t("Models unavailable on this PC") : view==="models" ? <>
      <CodexButton onClick={()=>choose()}>{t("As on PC")}{!value&&<FaCheck/>}</CodexButton>
      {models.map(m=><CodexButton key={m.model} onClick={()=>choose({model:m.model,mode:value?.mode})}>{m.name}{value?.model===m.model&&<FaCheck/>}</CodexButton>)}
    </> : view==="efforts" && value ? [undefined,...model?.efforts||[]].map(e=>
      <CodexButton key={e||"auto"} onClick={()=>choose({...value,effort:e})}>{t(e||"Automatic")}{e===value.effort&&<FaCheck/>}</CodexButton>)
      : <>
        <CodexButton className="codexRow" onClick={()=>page("models")}><span>{t("Model")}</span><b>{model?.name || t("As on PC")}</b><FaChevronRight/></CodexButton>
        {value && model ? <>
          {!!model.efforts.length && <CodexButton className="codexRow" onClick={()=>page("efforts")}><span>{t("Reasoning")}</span><b>{t(value.effort||"Automatic")}</b><FaChevronRight/></CodexButton>}
          <strong className="codexPrefLabel">{t("Mode")}</strong>
          <Focusable className="codexSegments" flow-children="horizontal">
            {([undefined,"default","plan"] as const).map(mode=><CodexButton key={mode||"auto"}
              className={value.mode===mode?"codexChosen":""} onClick={()=>choose({...value,mode})}>
              {t(mode==="plan"?"Plan":mode==="default"?"Normal":"Default")}
            </CodexButton>)}
          </Focusable>
        </> : <small>{t("Select a model for more options.")}</small>}
        <CodexButton variant="primary" onClick={back}>{t("Done")}</CodexButton>
      </>}
  </Focusable>
}

export const hasResult = (r:CodexState["turnSummary"]) => !!r && !!r.id && (r.fileCount>0 || r.commandCount>0);
export function ResultPanel({state,back}:{state:CodexState;back:()=>void}){
  const [text,set] = useState("");
  const [file,setFile] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const [r,load]=useState<TurnResult|null>();
  const cwd=state.threads.find(x=>x.id===state.threadId)?.cwd;
  useEffect(()=>{
    let active=true;
    if(state.turnSummary?.id)void taskResult(state.sessionId,state.threadId,state.turnSummary.id)
      .then(data=>{if(active)load(data)},()=>{if(active)load(null)});
    else load(null);
    return ()=>{active=false};
  },[state.sessionId,state.threadId,state.turnSummary?.id]);
  const exit = () => {seq.current++; if(text)set("");else back();};
  const open = async (ids:string[],path?:string)=>{
    const current=++seq.current;
    setFile(!!path);
    set(t("Loading..."));
    try {
      const details=await Promise.all(ids.slice(0,12).map(id=>itemDetail(state.sessionId,state.threadId,id,path)));
      if(seq.current===current)set(details.join("\n\n")+(ids.length>12?"\n[…]":""));
    } catch { if(seq.current===current)set(t("Details unavailable. Try again after refresh.")); }
  };
  useEffect(()=>{if(text)ref.current?.focus();},[text]);
  return <Focusable className="codexSheet codexResult" onCancelButton={e=>{e.preventDefault();e.stopPropagation();exit();}}>
    <CodexButton className="codexBack" onClick={exit}><FaArrowLeft/> {t("Task result")}</CodexButton>
    {!r && <span>{t(r===null?"Details unavailable. Try again after refresh.":"Loading...")}</span>}
    {text ? <Focusable tabIndex={0} ref={ref} className="codexCode codexPatch" onGamepadDirection={e=>{
      const b=e.detail.button;
      const el=ref.current;
      if(!el||![GamepadButton.DIR_DOWN,GamepadButton.DIR_UP].includes(b))return;
      const delta=b===GamepadButton.DIR_DOWN?80:-80;
      if(delta<0&&el.scrollTop<=0)return;
      e.stopPropagation();e.preventDefault();el.scrollTop+=delta;
    }}>{file ? <FilePatch text={text} cwd={cwd}/> : text}</Focusable> : r && <>
      <strong>{t("Files")}: {r.files.length} · {t("Commands")}: {r.commands.length}
        {!!r.duration && " · "+Math.round(r.duration/1000)+" "+t("sec")}</strong>
      {r.files.map(f=><CodexButton key={f.path} title={f.path} disabled={!f.ids.length} onClick={()=>void open(f.ids,f.path)}>
        <FileName path={f.path} cwd={cwd}/>{f.known&&<><span className="added">+{f.added}</span><span className="removed">−{f.removed}</span></>}
      </CodexButton>)}
      {r.commands.map((cmd,i)=><CodexButton key={i} disabled={!cmd.id} onClick={()=>void open([cmd.id])}>
        <span className="codexBreak">{cmd.command}</span><span className={cmd.exit===0?"added":"removed"}>{cmd.exit==null?t(cmd.status||"Command"):"exit "+cmd.exit}</span>
      </CodexButton>)}
    </>}
  </Focusable>
}

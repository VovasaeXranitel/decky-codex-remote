import { t } from "./i18n";
import { Focusable, GamepadButton } from "@decky/ui";
import { FaTerminal, FaChevronRight, FaFileAlt } from "react-icons/fa";
import { activityGroups } from "./activity-logic";
import { displayPath, patchRows } from "./feature-logic";
import { itemDetail } from "./api";
import {
  type FC,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  canConsumeControllerScroll,
  getControllerScrollDelta,
  isNearTranscriptTail,
  type ControllerScrollIntent,
} from "./scroll-logic";
import { statusLabel, transcriptLabel, type CodexState, type TranscriptItem } from "./model";

type CodexButtonProps = {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  title?: string;
  variant?: "default" | "primary" | "quiet" | "danger";
  onClick: () => void;
};

export const CodexButton: FC<CodexButtonProps> = ({
  children,
  className = "",
  disabled = false,
  title,
  variant = "default",
  onClick,
}) => {
  const activate = () => {
    if (!disabled) onClick();
  };

  return (
    <Focusable
      aria-disabled={disabled}
      aria-label={title}
      className={`codexButton codexButton-${variant}${disabled ? " codexButton-disabled" : ""}${className ? ` ${className}` : ""}`}
      focusClassName="codexFocus"
      noFocusRing
      onActivate={activate}
      onClick={activate}
      onOKButton={activate}
      role="button"
      tabIndex={0}
      title={title}
    >
      {children}
    </Focusable>
  );
};

export const StatusDot: FC<{ status: CodexState["status"]; withLabel?: boolean }> = ({ status, withLabel }) => (
  <span className="codexStatus" title={t(statusLabel[status])}>
    <span className={`codexStatusDot codexStatusDot-${status}`} />
    {withLabel && <span>{t(statusLabel[status])}</span>}
  </span>
);

export const TranscriptCard: FC<{ item: TranscriptItem; open?: () => void }> = ({ item, open }) => {
  const isCodeLike = item.kind === "command" || item.kind === "tool" || item.kind === "file";
  if (item.kind === "reasoning" && !item.body.trim()) return null;
  const preview = item.kind === "command"
    ? item.body.split("\n", 1)[0].replace(/^"[^"]*\\(?:pwsh|powershell)\.exe"\s+-Command\s+/i, "")
    : item.body;
  return (
    <article data-item-id={item.id} data-detail={open ? "yes" : undefined} onClick={open}
      className={`codexTranscriptItem codexTranscriptItem-${item.kind}`}>
      {item.kind !== "user" && item.kind !== "assistant" && <header className="codexTranscriptMeta">
        {open && (item.kind === "file" ? <FaFileAlt /> : <FaTerminal />)}
        <span>{t(item.title || transcriptLabel[item.kind])}{open && <FaChevronRight />}</span>
        {item.status && !["final_answer", "commentary", "sent"].includes(item.status) &&
          <span className="codexTranscriptState">{t(item.status)}</span>}
      </header>}
      {item.body && !open && (
        <div className={`codexTranscriptBody${isCodeLike ? " codexTranscriptCode" : ""}`}>
          {item.kind === "assistant" ? preview.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, i) =>
            i % 2 === 0 ? part : part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code>
              : <strong key={i}>{part.slice(2, -2)}</strong>
          ) : item.kind === "file" || item.kind === "system" || item.kind === "error" || item.kind === "event" || item.kind === "approval" ? t(preview) : preview}
        </div>
      )}
    </article>
  );
};

const intentForDirection = (button: number): ControllerScrollIntent | null => {
  if (button === GamepadButton.DIR_UP) return "up";
  if (button === GamepadButton.DIR_DOWN) return "down";
  return null;
};

const intentForButton = (button: number): ControllerScrollIntent | null => {
  if (button === GamepadButton.BUMPER_LEFT) return "page-up";
  if (button === GamepadButton.BUMPER_RIGHT) return "page-down";
  return null;
};

export function FileName({path,cwd}:{path:string;cwd?:string}) {
  const {name,folder}=displayPath(path,cwd);
  return <span className="codexFileName" title={path}><strong>{name}</strong>
    {folder && <small>{folder}</small>}</span>;
}

export function FilePatch({text,cwd}:{text:string;cwd?:string}) {
  return <div className="codexDiff">{patchRows(text).map(({kind,value,action},i)=>
    kind==="file" ? <details key={i}>
      <summary><FileName path={value} cwd={cwd}/><span>{t(action || "change")}</span></summary>
      <code>{value}</code>
    </details> : <code key={i} className={kind}>{value || " "}</code>
  )}</div>;
}

const places = new Map<string,{id:string;offset:number}>();
const details = new Map<string,string>();
export const TranscriptScroller: FC<{
  contextKey: string;
  sessionId: string;
  threadId: string;
  lastReadId?: string;
  items: TranscriptItem[];
  onExitTop: () => void;
  cwd?: string;
  onExitLeft?: () => void;
  status: CodexState["status"];
  onExitBottom?: () => void;
  onLoadOlder?: () => Promise<void>;
  loadingOlder?: boolean;
}> = ({ contextKey, cwd, status, items, sessionId, threadId, lastReadId, onExitTop, onExitLeft, onExitBottom, onLoadOlder, loadingOlder }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const boundary = useRef(lastReadId);
  const groups = activityGroups(items, boundary.current);
  const [detail, setDetail] = useState<{item: TranscriptItem; text: string; session: string} | null>(null);
  const open = (item: TranscriptItem) => {
    if(contextKey)details.set(contextKey,item.id);
    if (item.kind === "tool") {
      setDetail({item, text: item.body, session: sessionId});
      return;
    }
    const request = { item, text: t("Loading..."), session: sessionId };
    setDetail(request);
    const finish = (text: string) => setDetail(current => current === request ? { ...request, text } : current);
    void itemDetail(sessionId, threadId, item.id).then(finish, () => finish(t("Details unavailable. Try again after refresh.")));
  };
  const close = () => {
    details.delete(contextKey);
    setDetail(null);
    scrollerRef.current?.focus();
  };
  const sequence = detail && groups.find(group => group.some(item => item.id === detail.item.id));
  const current = sequence?.findIndex(item => item.id === detail?.item.id) ?? -1;
  const step = (delta: number) => {
    const target = sequence?.[current + delta];
    if (target) {
      if (detailRef.current) detailRef.current.scrollTop = 0;
      open(target);
    }
  };
  useEffect(() => {
    if (!detail) return;
    if (detail.session !== sessionId) { close(); return; }
    const timer = window.setTimeout(() => detailRef.current?.focus(), 100);
    return () => window.clearTimeout(timer);
  }, [detail?.item.id, sessionId]);
  const openVisible = () => {
    const list = scrollerRef.current;
    if (!list) return;
    const bounds = list.getBoundingClientRect();
    const card = [...list.querySelectorAll<HTMLElement>("[data-detail]")].find(el => {
      const rect = el.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.top < bounds.bottom;
    });
    const group = card && groups.find(g => g[0].id === card.dataset.itemId);
    const item = group?.[group.length - 1];
    if (item) open(item);
  };
  const listRef = useRef<HTMLDivElement | null>(null);
  const [away, setAway] = useState(false);
  const followTailRef = useRef(true);
  const previousLayout = useRef<{
    firstId: string | undefined; height: number; top: number;
    anchor?: { id: string; offset: number };
  } | null>(null);
  const tailItem = items[items.length - 1];
  const tailKey = items.length
    ? `${tailItem.id}:${tailItem.body.length}:${items.length}`
    : "empty";

  const scroll = (intent: ControllerScrollIntent) => {
    const element = scrollerRef.current;
    if (!element) return;
    element.scrollBy({ top: getControllerScrollDelta(intent, element.clientHeight), behavior: "auto" });
  };

  const consumeScroll = (event: { preventDefault: () => void; stopPropagation: () => void }, intent: ControllerScrollIntent | null): boolean => {
    const element = scrollerRef.current;
    if (!intent || !element) return false;
    if (!canConsumeControllerScroll(intent, element.scrollTop, element.clientHeight, element.scrollHeight)) {
      const exit = intent === "up" ? onExitTop : intent === "down" ? onExitBottom : undefined;
      if (exit) {
        event.preventDefault();
        event.stopPropagation();
        exit();
        return true;
      }
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    scroll(intent);
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const intent = event.key === "ArrowUp"
      ? "up"
      : event.key === "ArrowDown"
        ? "down"
        : event.key === "PageUp"
          ? "page-up"
          : event.key === "PageDown"
            ? "page-down"
            : null;
    consumeScroll(event, intent);
  };

  const followTail = () => {
    const element = scrollerRef.current;
    if (!element || !followTailRef.current) return;
    element.scrollTop = element.scrollHeight;
  };

  const readAnchor = (element: HTMLDivElement) => {
    const top = element.getBoundingClientRect().top;
    const card = [...element.querySelectorAll<HTMLElement>("[data-item-id]")]
      .find((item) => item.getBoundingClientRect().bottom > top + 2);
    return card?.dataset.itemId ? { id: card.dataset.itemId, offset: card.getBoundingClientRect().top - top } : undefined;
  };

  const restorePlace = (element: HTMLDivElement) => {
    const saved = places.get(contextKey);
    if (!saved) {
      followTailRef.current = true;
      setAway(false);
      followTail();
      return;
    }
    const card = [...element.querySelectorAll<HTMLElement>("[data-item-id]")]
      .find(el => el.dataset.itemId === saved.id);
    if (!card) return;
    followTailRef.current = false;
    // A tall message can be much shorter after switching to the wide layout.
    const offset = Math.max(saved.offset, 4 - card.offsetHeight);
    element.scrollTop += card.getBoundingClientRect().top - element.getBoundingClientRect().top - offset;
    setAway(!isNearTranscriptTail(element.scrollTop, element.clientHeight, element.scrollHeight));
    if (previousLayout.current) {
      previousLayout.current.top = element.scrollTop;
      previousLayout.current.anchor = readAnchor(element);
    }
  };

  useLayoutEffect(() => {
    const element = scrollerRef.current;
    if (!element || !element.clientHeight || !items.length) return;
    const previous = previousLayout.current;
    if (!previous) restorePlace(element);
    if(!previous && details.has(contextKey)){
      const item=items.find(i=>i.id===details.get(contextKey));
      if(item)open(item);
    }
    const prepended = previous && previous.firstId !== items[0]?.id;
    const anchor = previous?.anchor;
    const retained = anchor && (prepended || !followTailRef.current)
      ? [...element.querySelectorAll<HTMLElement>("[data-item-id]")].find((item) => item.dataset.itemId === anchor.id)
      : undefined;
    if (retained && anchor) {
      element.scrollTop += retained.getBoundingClientRect().top - element.getBoundingClientRect().top - anchor.offset;
    } else if (prepended && previous && element.scrollHeight > previous.height) {
      element.scrollTop = previous.top + element.scrollHeight - previous.height;
    } else {
      followTail();
    }
    previousLayout.current = { firstId: items[0]?.id, height: element.scrollHeight, top: element.scrollTop, anchor: readAnchor(element) };
  }, [items, tailKey]);

  useEffect(() => {
    const list = listRef.current;
    const element = scrollerRef.current;
    if (!list || !element || typeof ResizeObserver === "undefined") return;
    // Steam keeps Quick Access mounted while the full-screen route is active.
    const frame = element.ownerDocument.defaultView;
    let visible = !!element.clientHeight;
    const resume = () => {
      if (element.clientHeight && element.ownerDocument.hasFocus()) restorePlace(element);
    };
    const observer = new ResizeObserver(() => {
      const shown = !!element.clientHeight;
      if (shown && !visible) resume();
      else if (shown) followTail();
      visible = shown;
    });
    observer.observe(list);
    observer.observe(element);
    frame?.addEventListener("focus",resume);
    return () => {
      observer.disconnect();
      frame?.removeEventListener("focus",resume);
    };
  }, [contextKey]);

  return (
    <div className="codexHistoryFrame">
    <Focusable
      actionDescriptionMap={{
        [GamepadButton.DIR_RIGHT]: t("Details"),
        [GamepadButton.OK]: t("Reply"),
        [GamepadButton.OPTIONS]: t("Chat header"),
      }}
      aria-label={t("Conversation. Use up and down to scroll.")}
      className="codexTranscriptScroller"
      focusClassName="codexTranscriptScrollerFocus"
      noFocusRing
      // Steam's navigation node ignores tabIndex unless this runtime prop is set.
      // @ts-expect-error focusable is supported by Steam UI but omitted from Decky's public type.
      focusable={true}
      onButtonDown={(event) => consumeScroll(event, intentForButton(event.detail.button))}
      onOKButton={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onExitBottom?.();
      }}
      onOptionsButton={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onExitTop();
      }}
      onGamepadDirection={(event) => {
        if (event.detail.button === GamepadButton.DIR_LEFT && onExitLeft) {
          event.preventDefault();
          event.stopPropagation();
          onExitLeft();
        } else if (event.detail.button === GamepadButton.DIR_RIGHT) {
          event.preventDefault();
          event.stopPropagation();
          openVisible();
        } else consumeScroll(event, intentForDirection(event.detail.button));
      }}
      onSecondaryButton={onLoadOlder ? () => { if (!loadingOlder) void onLoadOlder(); } : undefined}
      onKeyDown={onKeyDown}
      onScroll={() => {
        const element = scrollerRef.current;
        if (element) {
          followTailRef.current = isNearTranscriptTail(element.scrollTop, element.clientHeight, element.scrollHeight);
          setAway(!followTailRef.current);
          if (previousLayout.current) {
            previousLayout.current.top = element.scrollTop;
            previousLayout.current.anchor = readAnchor(element);
            if(contextKey && element.clientHeight && element.ownerDocument.hasFocus()){
              if(followTailRef.current)places.delete(contextKey);
              else if(previousLayout.current.anchor)places.set(contextKey,previousLayout.current.anchor);
            }
          }
        }
      }}
      ref={scrollerRef}
      role="log"
      aria-live="off"
      tabIndex={0}
    >
      <div className="codexTranscriptList" ref={listRef}>
        {onLoadOlder && <button className="codexHistoryLoad" disabled={loadingOlder} onClick={() => void onLoadOlder()}>{loadingOlder ? t("Loading...") : t("Earlier messages")}</button>}
        {items.length ? groups.map((group, index) => {
          const item = group[group.length - 1];
          const preview = group.length === 1 ? item : {
            ...item, id: group[0].id, title: `${group.length} commands`,
          };
          return <TranscriptCard item={preview} key={`${preview.id}-${index}`}
            open={item.kind === "command" || item.kind === "file" || (item.kind === "tool" && !!item.body)
              ? () => open(item) : undefined} />;
        }) : (
          <div className="codexEmptyTranscript">{t("Connect to Codex to load the conversation.")}</div>
        )}
        <StatusDot status={status} withLabel />
      </div>
    </Focusable>
    {away && !detail && <CodexButton className="codexTail" onClick={() => {
      followTailRef.current = true;
      followTail();
      setAway(false);
      scrollerRef.current?.focus();
    }}>↓ {t("Latest")}</CodexButton>}
    {detail && detail.session === sessionId && (
      <Focusable className="codexDetail" ref={detailRef} {...{ focusable: true }} tabIndex={0}
        onButtonDown={event => {
          const button = event.detail.button;
          if (button !== GamepadButton.BUMPER_LEFT && button !== GamepadButton.BUMPER_RIGHT) return;
          event.preventDefault();
          event.stopPropagation();
          step(button === GamepadButton.BUMPER_LEFT ? -1 : 1);
        }}
        onCancelButton={event => { event.preventDefault(); event.stopPropagation(); close(); }}
        onGamepadDirection={event => {
          const intent = intentForDirection(event.detail.button);
          if (!intent) return;
          event.preventDefault();
          event.stopPropagation();
          const pane = detailRef.current;
          if (pane) pane.scrollBy({top: getControllerScrollDelta(intent, pane.clientHeight)});
        }}>
        <div className="codexDetailTools">
          <button className="codexDetailBack" onClick={close}>‹ {t(detail.item.title)}</button>
          {sequence && sequence.length > 1 && <>
            <button aria-label={t("Previous command")} disabled={!current} onClick={() => step(-1)}>‹</button>
            <span>{current + 1}/{sequence.length}</span>
            <button aria-label={t("Next command")} disabled={current === sequence.length - 1} onClick={() => step(1)}>›</button>
          </>}
        </div>
        {detail.item.kind === "file" ? <FilePatch text={detail.text} cwd={cwd}/> : <pre>{detail.text}</pre>}
      </Focusable>
    )}
    </div>
  );
};

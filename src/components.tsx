import { Focusable, GamepadButton } from "@decky/ui";
import {
  type FC,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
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
  <span className="codexStatus" title={statusLabel[status]}>
    <span className={`codexStatusDot codexStatusDot-${status}`} />
    {withLabel && <span>{statusLabel[status]}</span>}
  </span>
);

export const TranscriptCard: FC<{ item: TranscriptItem }> = ({ item }) => {
  const isCodeLike = item.kind === "command" || item.kind === "tool" || item.kind === "file";
  return (
    <article className={`codexTranscriptItem codexTranscriptItem-${item.kind}`}>
      <header className="codexTranscriptMeta">
        <span>{item.title || transcriptLabel[item.kind]}</span>
        {item.status && <span className="codexTranscriptState">{item.status}</span>}
      </header>
      {item.body && (
        <div className={`codexTranscriptBody${isCodeLike ? " codexTranscriptCode" : ""}`}>{item.body}</div>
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

export const TranscriptScroller: FC<{
  items: TranscriptItem[];
  onExitTop: () => void;
  onLoadOlder?: () => Promise<void>;
  loadingOlder?: boolean;
}> = ({ items, onExitTop, onLoadOlder, loadingOlder }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const followTailRef = useRef(true);
  const previousLayout = useRef<{ firstId: string | undefined; height: number; top: number } | null>(null);
  const tailItem = items[items.length - 1];
  const tailKey = items.length
    ? `${tailItem.id}:${tailItem.body.length}:${items.length}`
    : "empty";

  const scroll = (intent: ControllerScrollIntent) => {
    const element = scrollerRef.current;
    if (!element) return;
    element.scrollBy({ top: getControllerScrollDelta(intent, element.clientHeight), behavior: "auto" });
  };

  const consumeGamepad = (event: CustomEvent, intent: ControllerScrollIntent | null): boolean => {
    const element = scrollerRef.current;
    if (!intent || !element) return false;
    if (!canConsumeControllerScroll(intent, element.scrollTop, element.clientHeight, element.scrollHeight)) {
      if (intent === "up") {
        event.preventDefault();
        event.stopPropagation();
        onExitTop();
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
    if (!intent) return;
    event.preventDefault();
    event.stopPropagation();
    scroll(intent);
  };

  const followTail = () => {
    const element = scrollerRef.current;
    if (!element || !followTailRef.current) return;
    element.scrollTop = element.scrollHeight;
  };

  useLayoutEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;
    const previous = previousLayout.current;
    if (previous && previous.firstId !== items[0]?.id && element.scrollHeight > previous.height) {
      element.scrollTop = previous.top + element.scrollHeight - previous.height;
    } else {
      followTail();
    }
    previousLayout.current = { firstId: items[0]?.id, height: element.scrollHeight, top: element.scrollTop };
  }, [items, tailKey]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => followTail());
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  return (
    <Focusable
      actionDescriptionMap={{
        [GamepadButton.BUMPER_LEFT]: "Page up",
        [GamepadButton.BUMPER_RIGHT]: "Page down",
        ...(onLoadOlder ? { [GamepadButton.SECONDARY]: "Earlier messages" } : {}),
      }}
      aria-label="Conversation. Use up and down to scroll."
      className="codexTranscriptScroller"
      focusClassName="codexTranscriptScrollerFocus"
      // Steam's navigation node ignores tabIndex unless this runtime prop is set.
      // @ts-expect-error focusable is supported by Steam UI but omitted from Decky's public type.
      focusable={true}
      onButtonDown={(event) => consumeGamepad(event, intentForButton(event.detail.button))}
      onGamepadDirection={(event) => consumeGamepad(event, intentForDirection(event.detail.button))}
      onSecondaryButton={onLoadOlder ? () => { if (!loadingOlder) void onLoadOlder(); } : undefined}
      onKeyDown={onKeyDown}
      onScroll={() => {
        const element = scrollerRef.current;
        if (element) {
          followTailRef.current = isNearTranscriptTail(element.scrollTop, element.clientHeight, element.scrollHeight);
          if (previousLayout.current) previousLayout.current.top = element.scrollTop;
        }
      }}
      ref={scrollerRef}
      role="log"
      tabIndex={0}
    >
      <div className="codexTranscriptList" ref={listRef}>
        {onLoadOlder && <button className="codexHistoryLoad" disabled={loadingOlder} onClick={() => void onLoadOlder()}>{loadingOlder ? "Loading..." : "Earlier messages"}</button>}
        {items.length ? items.map((item, index) => (
          <TranscriptCard item={item} key={`${item.id}-${index}`} />
        )) : (
          <div className="codexEmptyTranscript">Connect to Codex to load the conversation.</div>
        )}
      </div>
    </Focusable>
  );
};

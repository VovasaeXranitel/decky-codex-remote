export type ControllerScrollIntent = "up" | "down" | "page-up" | "page-down";

const MESSAGE_STEP = 72;
const PAGE_RATIO = 0.85;
const TAIL_TOLERANCE = 64;

export const getControllerScrollDelta = (
  intent: ControllerScrollIntent,
  viewportHeight: number,
): number => {
  const direction = intent === "up" || intent === "page-up" ? -1 : 1;
  const distance = intent === "page-up" || intent === "page-down"
    ? Math.max(MESSAGE_STEP, Math.round(viewportHeight * PAGE_RATIO))
    : MESSAGE_STEP;

  return direction * distance;
};

export const canConsumeControllerScroll = (
  intent: ControllerScrollIntent,
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
): boolean => {
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  const boundaryTolerance = 0.5;
  return intent === "up" || intent === "page-up"
    ? scrollTop > boundaryTolerance
    : scrollTop < maxScrollTop - boundaryTolerance;
};

export const isNearTranscriptTail = (
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
): boolean => scrollHeight - scrollTop - clientHeight <= TAIL_TOLERANCE;

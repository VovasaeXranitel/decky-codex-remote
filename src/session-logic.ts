import type { CodexState } from "./model";

type SendMessageState = {
  hasComputer: boolean;
  isAuthorized: boolean;
  reply: string;
  status: CodexState["status"];
  threadId: string;
};

export const canSendMessage = ({
  hasComputer,
  isAuthorized,
  reply,
  status,
  threadId,
}: SendMessageState): boolean => Boolean(
  hasComputer
  && isAuthorized
  && reply.trim()
  && status !== "disconnected"
  && threadId,
);

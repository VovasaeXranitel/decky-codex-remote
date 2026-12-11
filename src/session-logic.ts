import type { CodexState } from "./model";

export type ConnectionMode = "lan" | "remote";

export const getInitialConnectionMode = (serverUrl: string): ConnectionMode =>
  serverUrl.trim() ? "remote" : "lan";

type SendMessageState = {
  hasEndpoint: boolean;
  hasSecureToken: boolean;
  reply: string;
  status: CodexState["status"];
  threadId: string;
};

export const canSendMessage = ({
  hasEndpoint,
  hasSecureToken,
  reply,
  status,
  threadId,
}: SendMessageState): boolean => Boolean(
  hasEndpoint
  && hasSecureToken
  && reply.trim()
  && status !== "disconnected"
  && threadId,
);

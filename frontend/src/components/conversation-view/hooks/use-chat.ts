import { useEffect, useSyncExternalStore } from "react";
import type { ChatState } from "../chat.ts";
import { chatOf } from "../open-chats.ts";
import type { OutgoingMessage } from "../outgoing-message.ts";
import { isRunning } from "../turns.ts";

export interface LiveChat extends ChatState {
  isAnswering: boolean;
  /** Does nothing while an answer is on its way. A message that couldn't be sent comes back as `unsent`. */
  send: (dataSetId: number, message: OutgoingMessage) => Promise<void>;
  /** The message is being changed, so it is no longer the one that couldn't be sent. */
  forgetUnsent: () => void;
  retryLoading: () => Promise<void>;
  /** Starts over after the connection was "lost". */
  reconnect: () => void;
}

/** A conversation, loaded and kept up to date while an answer is on its way. */
export function useChat(conversationId: number): LiveChat {
  const chat = chatOf(conversationId);
  const state = useSyncExternalStore(chat.subscribe, chat.getState);

  useEffect(() => {
    void chat.load();
  }, [chat]);

  return {
    ...state,
    isAnswering: isRunning(state.turns[state.turns.length - 1]),
    send: chat.send,
    forgetUnsent: chat.forgetUnsent,
    retryLoading: chat.load,
    reconnect: chat.reconnect,
  };
}

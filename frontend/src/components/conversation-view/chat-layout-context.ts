import { createContext, useContext } from "react";
import type { RecentPanelState } from "./recent/use-recent-panel.ts";

export interface ChatLayoutValue {
  /** Null for people who can't chat here. */
  newChatPath: string | null;
  /** Null for people whose own chats the server doesn't list. */
  recent: RecentPanelState | null;
}

export const ChatLayoutContext = createContext<ChatLayoutValue>({ newChatPath: null, recent: null });

export const useChatLayout = () => useContext(ChatLayoutContext);

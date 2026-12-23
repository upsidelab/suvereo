import { Chat } from "./chat.ts";

const chats = new Map<number, Chat>();
const activityListeners = new Set<() => void>();

function forget(id: number, chat: Chat): void {
  chat.close();
  if (chats.get(id) === chat) chats.delete(id);
}

/** The conversation of this tab with that id: the same one until nobody looks at it and no answer is on its way. */
export function chatOf(conversationId: number): Chat {
  let chat = chats.get(conversationId);
  if (!chat) {
    chat = new Chat(conversationId, {
      onIdle: (idle) => forget(conversationId, idle),
      onActivity: () => activityListeners.forEach((listener) => listener()),
    });
    chats.set(conversationId, chat);
  }
  return chat;
}

/** Calls back when any conversation of this tab gets a message or the end of an answer. */
export function onChatActivity(listener: () => void): () => void {
  activityListeners.add(listener);
  return () => {
    activityListeners.delete(listener);
  };
}

/** The first question of a conversation of this tab, which the server only has once it is answered. */
export const firstQuestionOf = (conversationId: number): string | undefined =>
  chats.get(conversationId)?.getState().turns[0]?.question?.text;

/** For the end of a session, so that nothing is left for whoever signs in next. */
export function closeChats(): void {
  chats.forEach((chat, id) => forget(id, chat));
}

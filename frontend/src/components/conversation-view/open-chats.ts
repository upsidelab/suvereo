import { Chat } from "./chat.ts";

const chats = new Map<number, Chat>();

function forget(id: number, chat: Chat): void {
  chat.close();
  if (chats.get(id) === chat) chats.delete(id);
}

/** The conversation of this tab with that id: the same one until nobody looks at it and no answer is on its way. */
export function chatOf(conversationId: number): Chat {
  let chat = chats.get(conversationId);
  if (!chat) {
    chat = new Chat(conversationId, (idle) => forget(conversationId, idle));
    chats.set(conversationId, chat);
  }
  return chat;
}

/** For the end of a session, so that nothing is left for whoever signs in next. */
export function closeChats(): void {
  chats.forEach((chat, id) => forget(id, chat));
}

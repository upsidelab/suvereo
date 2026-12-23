import type { Message } from "@/lib/types.ts";
import { type ChatFile, createTurn, type Turn } from "./turns.ts";

const toSavedFile = (message: Message): ChatFile => ({
  name: message.file_name ?? "",
  extension: message.file_type ?? "",
  id: message.file_id,
  isGone: message.file_id === null,
});

/** The saved messages of a conversation, oldest first, grouped by the question they answer. */
export function turnsFromHistory(messages: Message[]): Turn[] {
  const turns: Turn[] = [];
  let attachments: ChatFile[] = [];

  const open = (turn: Partial<Turn> = {}) => {
    turns.push(createTurn({ ...turn, attachments }));
    attachments = [];
    return turns[turns.length - 1];
  };
  // Some conversations have two answers in a row; the second one gets a turn of its own.
  const unanswered = () => {
    const last = turns[turns.length - 1];
    return !last || last.answerId !== null || last.notice !== null ? open() : last;
  };

  for (const message of messages) {
    switch (message.type) {
      case "file":
        // The person's files are saved before their question, the agent's after its answer.
        if (message.file_source === "agent") {
          (turns[turns.length - 1] ?? open()).files.push(toSavedFile(message));
        } else {
          attachments.push(toSavedFile(message));
        }
        break;
      case "human":
      case "event":
        open({ question: { type: message.type, text: message.text } });
        break;
      case "intermediate_step":
        if (message.text.trim()) unanswered().steps.push({ toolName: null, words: message.text.trim() });
        break;
      case "ai":
        Object.assign(unanswered(), { answer: message.text, answerId: message.id });
        break;
      case "notice":
        unanswered().notice = message.text;
        break;
    }
  }
  if (attachments.length > 0) open();
  return turns;
}

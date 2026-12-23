import { toChatFile } from "./chat-files.ts";
import { failTurn, type Progress, type Turn } from "./turns.ts";

/** What the server sends over the chat socket while it answers (ChatConsumer). */
export type ChatEvent =
  | { event: "on_parser_stream"; data: { chunk: string } }
  | { event: "message_end" }
  | { event: "tool_call"; data: { tool_name: string } }
  | { event: "tool_done" }
  | { event: "file_attached"; data: { id: number; filename: string } }
  | { event: "message_id"; data: { output: number; text: string } }
  | { event: "error"; data: { output: string } };

const WRITING: Progress = { haveWordsEnded: false, isCut: false };

function addToken(turn: Turn, progress: Progress, token: string): Turn {
  // Words that ended and are followed by others, not by a tool, are from a try that broke off.
  if (progress.haveWordsEnded) return { ...turn, steps: [], answer: token, progress: WRITING };
  if (progress.isCut) return turn;
  return { ...turn, answer: turn.answer + token };
}

/** How a running turn changes with an event. A turn that is over stays as it is. */
export function applyEvent(turn: Turn, event: ChatEvent): Turn {
  const { progress } = turn;
  if (!progress) return turn;

  switch (event.event) {
    case "on_parser_stream":
      return addToken(turn, progress, event.data.chunk);
    case "message_end":
      return { ...turn, progress: { ...progress, haveWordsEnded: true } };
    case "tool_call": {
      const words = progress.isCut ? "" : turn.answer.trim();
      const step = { toolName: event.data.tool_name, words };
      return { ...turn, steps: [...turn.steps, step], answer: "", progress: WRITING };
    }
    case "tool_done":
      // Words still here belong to a tool whose start was missed.
      return progress.isCut ? { ...turn, answer: "", progress: WRITING } : turn;
    case "file_attached":
      return { ...turn, files: [...turn.files, toChatFile(event.data.filename, event.data.id)] };
    case "message_id":
      return { ...turn, answer: event.data.text, answerId: event.data.output, progress: null };
    case "error":
      return failTurn(turn, event.data.output);
    default:
      return turn;
  }
}

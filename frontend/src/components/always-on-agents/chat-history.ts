import { AlwaysOnEvent, AlwaysOnTurn } from "@/lib/types.ts";

export const USER_MESSAGE_TYPE = "user.message";

export type ChatMessageItem = {
  kind: "message";
  eventId: number;
  text: string;
  status: AlwaysOnEvent["status"];
  reply: string | null;
  error: string | null;
};

export type ChatSummaryItem = {
  kind: "summary";
  key: string;
  processed: number;
  waiting: number;
};

export type ChatItem = ChatMessageItem | ChatSummaryItem;

const isProcessed = (event: AlwaysOnEvent) => event.status === "finished" || event.status === "failed";

export function compileChatHistory(events: AlwaysOnEvent[], turnsByEvent: Map<number, AlwaysOnTurn[]>): ChatItem[] {
  const items: ChatItem[] = [];
  let summary: ChatSummaryItem | null = null;

  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    if (event.type !== USER_MESSAGE_TYPE) {
      if (!summary) {
        summary = { kind: "summary", key: `summary-${event.id}`, processed: 0, waiting: 0 };
        items.push(summary);
      }
      if (isProcessed(event)) summary.processed += 1;
      else summary.waiting += 1;
      continue;
    }

    summary = null;
    const turns = turnsByEvent.get(event.id) ?? [];
    const lastTurn = turns[turns.length - 1];
    items.push({
      kind: "message",
      eventId: event.id,
      text: String(event.input.text ?? ""),
      status: event.status,
      reply: event.status === "finished" ? (lastTurn?.reply ?? null) : null,
      error: event.status === "failed" ? (lastTurn?.error || "The agent could not answer this message.") : null,
    });
  }
  return items;
}

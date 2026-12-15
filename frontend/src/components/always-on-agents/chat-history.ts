import { AlwaysOnEvent, AlwaysOnTurn } from "@/lib/types.ts";

export const USER_MESSAGE_TYPE = "user.message";

export const acceptsUserMessages = (acceptedEventTypes: string[]) => acceptedEventTypes.includes(USER_MESSAGE_TYPE);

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

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 };

const phase = (event: AlwaysOnEvent) => (isProcessed(event) ? 0 : event.status === "in_progress" ? 1 : 2);

const byProcessingOrder = (a: AlwaysOnEvent, b: AlwaysOnEvent) => {
  const byPhase = phase(a) - phase(b);
  if (byPhase) return byPhase;
  if (phase(a) === 0) {
    const finished = Date.parse(a.finishedAt ?? a.createdAt) - Date.parse(b.finishedAt ?? b.createdAt);
    return finished || a.id - b.id;
  }
  if (phase(a) === 2) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.id - b.id;
  return a.id - b.id;
};

export function compileChatHistory(events: AlwaysOnEvent[], turnsByEvent: Map<number, AlwaysOnTurn[]>): ChatItem[] {
  const items: ChatItem[] = [];
  let summary: ChatSummaryItem | null = null;

  for (const event of [...events].sort(byProcessingOrder)) {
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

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
  processedMore: boolean;
  waiting: number;
  waitingMore: boolean;
};

export type ChatItem = ChatMessageItem | ChatSummaryItem;

export type ChatSource = {
  messages: AlwaysOnEvent[];
  recent: AlwaysOnEvent[];
  recentHasMore: boolean;
  active: AlwaysOnEvent[];
  activeHasMore: boolean;
  windowSize: number;
};

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 };

const finishedKey = (event: AlwaysOnEvent): [number, number] => [
  Date.parse(event.finishedAt ?? event.createdAt),
  event.id,
];

const compareKeys = (a: [number, number], b: [number, number]) => a[0] - b[0] || a[1] - b[1];

const byFinished = (a: AlwaysOnEvent, b: AlwaysOnEvent) => compareKeys(finishedKey(a), finishedKey(b));

const byQueueOrder = (a: AlwaysOnEvent, b: AlwaysOnEvent) => {
  const inProgress = Number(b.status === "in_progress") - Number(a.status === "in_progress");
  if (inProgress) return inProgress;
  if (a.status === "in_progress") return a.id - b.id;
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.id - b.id;
};

const emptySummary = (key: string): ChatSummaryItem => ({
  kind: "summary",
  key,
  processed: 0,
  processedMore: false,
  waiting: 0,
  waitingMore: false,
});

function toMessageItem(event: AlwaysOnEvent, turnsByEvent: Map<number, AlwaysOnTurn[]>): ChatMessageItem {
  const turns = turnsByEvent.get(event.id) ?? [];
  const lastTurn = turns[turns.length - 1];
  return {
    kind: "message",
    eventId: event.id,
    text: String(event.input.text ?? ""),
    status: event.status,
    reply: event.status === "finished" ? (lastTurn?.reply ?? null) : null,
    error: event.status === "failed" ? (lastTurn?.error || "The agent could not answer this message.") : null,
  };
}

function trailingSummary(source: ChatSource, last: AlwaysOnEvent | undefined): ChatSummaryItem | null {
  const lastKey = last ? finishedKey(last) : null;
  const after = (event: AlwaysOnEvent) => !lastKey || compareKeys(finishedKey(event), lastKey) > 0;
  const processed = source.recent.filter(event => event.type !== USER_MESSAGE_TYPE && after(event)).length;
  const windowReachesLast = lastKey !== null && source.recent.some(event => !after(event));
  const processedMore = source.recentHasMore && !windowReachesLast;
  if (!processed && !processedMore) return null;
  return { ...emptySummary("trailing"), processed, processedMore };
}

export function compileChatHistory(source: ChatSource, turnsByEvent: Map<number, AlwaysOnTurn[]>): ChatItem[] {
  const items: ChatItem[] = [];
  const messages = [...source.messages].sort(byFinished);

  for (const message of messages) {
    if (message.eventCountBetweenPreviousOfType) items.push({ ...emptySummary(`before-${message.id}`), processed: message.eventCountBetweenPreviousOfType });
    items.push(toMessageItem(message, turnsByEvent));
  }

  let summary = trailingSummary(source, messages[messages.length - 1]);
  if (summary) items.push(summary);

  for (const event of [...source.active].sort(byQueueOrder)) {
    if (event.type === USER_MESSAGE_TYPE) {
      summary = null;
      items.push(toMessageItem(event, turnsByEvent));
      continue;
    }
    if (!summary) {
      summary = emptySummary(`waiting-${event.id}`);
      items.push(summary);
    }
    summary.waiting += 1;
  }

  if (source.activeHasMore) {
    const summaries = items.filter((item): item is ChatSummaryItem => item.kind === "summary");
    const waiting = summaries.reduce((total, item) => total + item.waiting, 0);
    const last = summaries[summaries.length - 1];
    if (last && waiting > source.windowSize) last.waiting = Math.max(0, last.waiting - (waiting - source.windowSize));
    if (summary) summary.waitingMore = true;
    else items.push({ ...emptySummary("waiting-more"), waitingMore: true });
  }
  return items;
}

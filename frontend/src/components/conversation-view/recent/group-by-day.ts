import { calendarDaysSince } from "@/lib/time.ts";
import type { ConversationListItem } from "@/lib/types.ts";

const GROUPS = [
  { label: "Today", upToDaysAgo: 0 },
  { label: "Yesterday", upToDaysAgo: 1 },
  { label: "Previous 7 days", upToDaysAgo: 7 },
  { label: "Older", upToDaysAgo: Infinity },
];

export interface ChatGroup {
  label: string;
  chats: ConversationListItem[];
}

export function groupByDay(chats: ConversationListItem[]): ChatGroup[] {
  const groups = GROUPS.map(({ label }) => ({ label, chats: [] as ConversationListItem[] }));
  for (const chat of chats) {
    const daysAgo = calendarDaysSince(chat.last_activity_at);
    groups[GROUPS.findIndex(({ upToDaysAgo }) => daysAgo <= upToDaysAgo)].chats.push(chat);
  }
  return groups.filter((group) => group.chats.length > 0);
}

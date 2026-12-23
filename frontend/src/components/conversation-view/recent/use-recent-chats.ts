import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import type { ConversationListItem } from "@/lib/types.ts";
import { onChatActivity } from "../open-chats.ts";

const api = new ApiClient(authenticationProviderInstance);

const byActivity = (a: ConversationListItem, b: ConversationListItem) =>
  Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at) || b.id - a.id;

/** Activity moves conversations to the first page, so any other page can bring some that are here already. */
function merge(known: ConversationListItem[], loaded: ConversationListItem[]): ConversationListItem[] {
  const all = new Map(known.map((item) => [item.id, item]));
  for (const item of loaded) {
    const existing = all.get(item.id);
    if (!existing || item.last_activity_at >= existing.last_activity_at) all.set(item.id, item);
  }
  return [...all.values()].sort(byActivity);
}

export interface RecentChats {
  /** Null until the first ones load. */
  chats: ConversationListItem[] | null;
  hasMore: boolean;
  hasFailed: boolean;
  loadMore: () => void;
}

/** The person's own conversations in a workspace, those with the newest activity first. */
export function useRecentChats(dataSetId: number): RecentChats {
  const [chats, setChats] = useState<ConversationListItem[] | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(1);
  const [failedPage, setFailedPage] = useState<number | null>(null);
  const pageOnItsWay = useRef<number | null>(null);

  const load = useCallback(async (page: number) => {
    const { results, next } = await api.conversations().getConversations(dataSetId, page, { mine: true });
    setChats((known) => merge(known ?? [], results));
    setNextPage((current) => (current === page ? (next ? page + 1 : null) : current));
  }, [dataSetId]);

  /** The next one brings what a failed one missed. */
  const refresh = useCallback(() => void load(1).catch(() => {}), [load]);

  const loadMore = useCallback(() => {
    if (nextPage === null || pageOnItsWay.current === nextPage) return;
    pageOnItsWay.current = nextPage;
    if (nextPage > 1) refresh();
    setFailedPage(null);
    load(nextPage).catch(() => setFailedPage(nextPage)).finally(() => {
      pageOnItsWay.current = null;
    });
  }, [load, refresh, nextPage]);

  useEffect(() => {
    if (chats === null) loadMore();
  }, [chats, loadMore]);

  useEffect(() => onChatActivity(refresh), [refresh]);

  return { chats, hasMore: nextPage !== null, hasFailed: nextPage !== null && failedPage === nextPage, loadMore };
}

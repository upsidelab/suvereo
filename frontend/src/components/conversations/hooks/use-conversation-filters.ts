import { useSearchParams } from "react-router-dom";
import { readId, useChangeFilters } from "@/hooks/use-change-filters.ts";
import { ConversationListItem } from "@/lib/types.ts";

type Origin = ConversationListItem["origin"];

export interface ConversationFilters {
  mine: boolean;
  agentId?: number;
  /** Only everyone's conversations can be narrowed to one. */
  origin?: Origin;
  search: string;
  /** More than Mine or Everyone. */
  isFiltered: boolean;
  setMine: (mine: boolean) => void;
  setAgentId: (agentId: number | undefined) => void;
  setOrigin: (origin: Origin | undefined) => void;
  setSearch: (search: string) => void;
  clear: () => void;
}

/** The filters of the conversations list, kept in the URL. It opens on Everyone for someone who can't chat. */
export function useConversationFilters(canViewAll: boolean, canConverse: boolean): ConversationFilters {
  const [searchParams] = useSearchParams();
  const change = useChangeFilters();

  const mine = !canViewAll || (searchParams.get("mine") ?? String(canConverse)) !== "false";
  const agentId = readId(searchParams.get("agent_id"));
  const requestedOrigin = searchParams.get("origin");
  const origin = !mine && (requestedOrigin === "panel" || requestedOrigin === "api") ? requestedOrigin : undefined;
  const search = searchParams.get("search")?.trim() ?? "";

  return {
    mine,
    agentId,
    origin,
    search,
    isFiltered: agentId !== undefined || origin !== undefined || search !== "",
    setMine: (isMine) => change(isMine ? { mine: "true", origin: undefined } : { mine: "false" }),
    setAgentId: (id) => change({ agent_id: id?.toString() }),
    setOrigin: (value) => change({ origin: value }),
    // Back leaves the list instead of going through the words typed.
    setSearch: (words) => change({ search: words }, { replace: true }),
    clear: () => change({ agent_id: undefined, origin: undefined, search: undefined }),
  };
}

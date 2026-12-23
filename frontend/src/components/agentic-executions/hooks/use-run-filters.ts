import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ACTIVE_STATUSES, RUN_STATUSES } from "@/components/agentic-executions/runs.ts";
import { readId, useChangeFilters } from "@/hooks/use-change-filters.ts";
import { AgenticExecutionStatus } from "@/lib/types.ts";

export type RunsTab = "all" | "running" | "failed";

const TAB_STATUSES: Record<RunsTab, AgenticExecutionStatus[]> = {
  all: [],
  running: ACTIVE_STATUSES,
  failed: ["failed"],
};
const TABS = Object.keys(TAB_STATUSES) as RunsTab[];

export interface RunFilters {
  statuses: AgenticExecutionStatus[];
  /** Undefined for statuses without a tab, which only a link sets. */
  tab?: RunsTab;
  /** Can be an agent that is deleted, or that the person may not see. */
  agentId?: number;
  mine: boolean;
  isFiltered: boolean;
  setTab: (tab: RunsTab) => void;
  setAgentId: (agentId: number | undefined) => void;
  setMine: (mine: boolean) => void;
  clear: () => void;
}

/** The filters of the runs list, kept in the URL. */
export function useRunFilters(canViewAll: boolean): RunFilters {
  const [searchParams] = useSearchParams();
  const change = useChangeFilters();

  const requestedStatuses = searchParams.get("status");
  const statuses = useMemo(() => {
    const requested = requestedStatuses?.split(",") ?? [];
    return RUN_STATUSES.filter((status) => requested.includes(status));
  }, [requestedStatuses]);

  const agentId = readId(searchParams.get("agent_id"));
  const mine = canViewAll && searchParams.get("mine") === "true";

  return {
    statuses,
    tab: TABS.find((tab) => TAB_STATUSES[tab].join() === statuses.join()),
    agentId,
    mine,
    isFiltered: statuses.length > 0 || agentId !== undefined || mine,
    setTab: (tab) => change({ status: TAB_STATUSES[tab].join() }),
    setAgentId: (id) => change({ agent_id: id?.toString() }),
    setMine: (isMine) => change({ mine: isMine ? "true" : undefined }),
    clear: () => change({ status: undefined, agent_id: undefined, mine: undefined }),
  };
}

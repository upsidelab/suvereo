import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ACTIVE_STATUSES, RUN_STATUSES } from "@/components/agentic-executions/runs.ts";
import { DEFAULT_PAGE_PARAM } from "@/components/util/paginated-table.tsx";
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
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedStatuses = searchParams.get("status");
  const statuses = useMemo(() => {
    const requested = requestedStatuses?.split(",") ?? [];
    return RUN_STATUSES.filter((status) => requested.includes(status));
  }, [requestedStatuses]);

  const requestedAgent = searchParams.get("agent_id") ?? "";
  const agentId = /^\d+$/.test(requestedAgent) ? Number(requestedAgent) : undefined;
  const mine = canViewAll && searchParams.get("mine") === "true";

  const change = (values: Record<string, string | undefined>) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(DEFAULT_PAGE_PARAM);
      Object.entries(values).forEach(([name, value]) => (value ? next.set(name, value) : next.delete(name)));
      return next;
    });
  };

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

import { MutableRefObject, useEffect, useRef, useState } from "react";
import { ACTIVE_STATUSES } from "@/components/agentic-executions/runs.ts";
import { ApiClient } from "@/lib/api.ts";
import { AgenticExecutionFilters } from "@/lib/api/agentic-executions.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);

/** In refreshes, so about 30 seconds. */
const RECOUNT_FAILED_AFTER = 6;

/** A count is missing until it loads. */
export interface RunCounts {
  running?: number;
  waiting?: number;
  failed?: number;
}

type CountFilters = Omit<AgenticExecutionFilters, "statuses">;

async function countActive(filters: CountFilters) {
  const active = await api.agenticExecutions().list({ ...filters, statuses: ACTIVE_STATUSES });
  const isOnePage = active.results.length === active.count;
  const waiting = isOnePage
    ? active.results.filter(({ status }) => status === "pending").length
    : (await api.agenticExecutions().list({ ...filters, statuses: ["pending"] })).count;
  const ids = active.results.map(({ id }) => id).join();
  return { counts: { running: Math.max(0, active.count - waiting), waiting }, ids };
}

/**
 * Counts again when refreshSignal changes. Each count downloads a page of runs with their results, so the failed ones
 * are counted again only when another run is active or shown in the list, and otherwise after a few refreshes.
 */
export function useRunCounts(
  { datasetId, agentId, mine }: CountFilters,
  refreshSignal: number,
  shownRuns: MutableRefObject<string>,
): RunCounts {
  const filtersKey = [datasetId, agentId, mine].join();
  const [counted, setCounted] = useState<{ filtersKey: string; counts: RunCounts }>({ filtersKey, counts: {} });
  const currentRequest = useRef<{ filtersKey: string } | null>(null);
  const failedCount = useRef<{ runs: string; signal: number } | null>(null);

  useEffect(() => {
    failedCount.current = null;
  }, [filtersKey]);

  useEffect(() => {
    if (currentRequest.current?.filtersKey === filtersKey) return;
    const request = { filtersKey };
    currentRequest.current = request;
    const filters = { datasetId, agentId, mine };
    const isCurrent = () => currentRequest.current === request;
    const show = (counts: RunCounts) => setCounted((previous) => ({
      filtersKey,
      counts: previous.filtersKey === filtersKey ? { ...previous.counts, ...counts } : counts,
    }));

    const count = async () => {
      const active = await countActive(filters);
      if (!isCurrent()) return;
      show(active.counts);

      const runs = `${active.ids}|${shownRuns.current}`;
      const last = failedCount.current;
      if (last?.runs === runs && refreshSignal - last.signal < RECOUNT_FAILED_AFTER) return;
      const failed = (await api.agenticExecutions().list({ ...filters, statuses: ["failed"] })).count;
      if (!isCurrent()) return;
      failedCount.current = { runs, signal: refreshSignal };
      show({ failed });
    };

    count()
      .catch((error: unknown) => console.error("Failed to count the runs:", error))
      .finally(() => {
        if (isCurrent()) currentRequest.current = null;
      });
  }, [datasetId, agentId, mine, filtersKey, refreshSignal, shownRuns]);

  return counted.filtersKey === filtersKey ? counted.counts : {};
}

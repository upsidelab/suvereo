import { useCallback, useRef, useState } from "react";
import { useCanStartRuns } from "@/components/agentic-executions/hooks/use-can-start-runs.ts";
import { useRefreshSignal } from "@/components/agentic-executions/hooks/use-refresh-signal.ts";
import { useRunCounts } from "@/components/agentic-executions/hooks/use-run-counts.ts";
import { RunsTab, useRunFilters } from "@/components/agentic-executions/hooks/use-run-filters.ts";
import { InitialRun, NewRunDialog } from "@/components/agentic-executions/new-run-dialog.tsx";
import { NoRuns } from "@/components/agentic-executions/no-runs.tsx";
import { RunFilterBar } from "@/components/agentic-executions/run-filter-bar.tsx";
import { RunRow } from "@/components/agentic-executions/run-row.tsx";
import { useRunTypes } from "@/components/agentic-executions/run-types.ts";
import { isActive, runAgentName } from "@/components/agentic-executions/runs.ts";
import { Button } from "@/components/ui/button.tsx";
import { Tabs, TabsContent } from "@/components/ui/tabs.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PaginatedTable } from "@/components/util/paginated-table.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { AgenticExecution } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

const NO_MATCH_TITLE: Record<RunsTab, string> = {
  all: "No runs match these filters",
  running: "No runs are running or waiting",
  failed: "No failed runs",
};

interface ExecutionsListProps {
  dataSetId: number;
}

export function ExecutionsList({ dataSetId }: ExecutionsListProps) {
  const { availableAgents, isLoadingAgents, hasDataSetPermission } = useApplicationContext()!;
  const canStartRuns = useCanStartRuns();
  const canViewAll = hasDataSetPermission(PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL);
  const runTypes = useRunTypes(canStartRuns);

  const filters = useRunFilters(canViewAll);
  const { statuses, agentId, mine, isFiltered } = filters;

  const [hasNoRuns, setHasNoRuns] = useState(false);
  const [hasActiveRows, setHasActiveRows] = useState(false);
  const [isRowMenuOpen, setIsRowMenuOpen] = useState(false);
  const [isRunAgainOpen, setIsRunAgainOpen] = useState(false);
  const [runToRepeat, setRunToRepeat] = useState<InitialRun>();
  const listRef = useRef<HTMLDivElement>(null);

  const [isLive, setIsLive] = useState(false);
  const refreshSignal = useRefreshSignal(isLive);
  const shownRuns = useRef("");
  const counts = useRunCounts({ datasetId: dataSetId, agentId, mine }, refreshSignal, shownRuns);
  const hasActiveRuns = hasActiveRows || !!counts.running || !!counts.waiting;
  const isMissingCounts = counts.running === undefined || counts.failed === undefined;
  const shouldRefresh = hasActiveRuns || isMissingCounts;
  if (shouldRefresh !== isLive) setIsLive(shouldRefresh);

  const loadItems = useCallback(
    (page: number, signal?: AbortSignal) =>
      api.agenticExecutions().list({ datasetId: dataSetId, agentId, statuses, mine }, page, signal),
    [dataSetId, agentId, statuses, mine],
  );

  const focusList = () => listRef.current?.focus({ preventScroll: true });
  const clearFilters = () => {
    focusList();
    filters.clear();
  };

  const canRunAgain = (run: AgenticExecution) =>
    run.status !== "in_progress" && runTypes.agents.some(({ agent, definitions }) =>
      agent.id === run.agent && definitions.some(({ key }) => key === run.execution_key));

  const runAgain = (run: AgenticExecution) => {
    const initial = { agentId: run.agent, executionKey: run.execution_key, input: run.input };
    setRunToRepeat(initial);
    setIsRunAgainOpen(true);
    // Only the run itself lists its files.
    api.agenticExecutions().get(run.id)
      .then(({ files }) => setRunToRepeat((current) =>
        current === initial ? { ...initial, hadFiles: files.length > 0 } : current))
      .catch((error: unknown) => console.error("Failed to look up the run's files:", error));
  };

  return (
    <Tabs activationMode="manual" value={filters.tab ?? ""} onValueChange={(tab) => filters.setTab(tab as RunsTab)}>
      {!hasNoRuns && (
        <RunFilterBar
          filters={filters}
          counts={counts}
          canViewAll={canViewAll}
          onClear={clearFilters}
          focusList={focusList}
        />
      )}
      <TabsContent ref={listRef} value={filters.tab ?? ""} tabIndex={-1}>
        <PaginatedTable
          loadItems={loadItems}
          refreshSignal={refreshSignal}
          holdRows={isRowMenuOpen}
          onItemsShown={({ results, count }) => {
            setHasNoRuns(!isFiltered && count === 0);
            setHasActiveRows(results.some(isActive));
            shownRuns.current = results.map(({ id, status }) => `${id}:${status}`).join();
            if (runTypes.hasFailed) runTypes.retry();
            // A menu that goes away with its row doesn't say that it closed.
            setIsRowMenuOpen(false);
          }}
          emptyState={isFiltered ? (
            <EmptyState
              illustration="empty-list"
              title={NO_MATCH_TITLE[agentId !== undefined || mine ? "all" : filters.tab ?? "all"]}
            >
              <Button variant="outline" onClick={clearFilters}>Show all runs</Button>
            </EmptyState>
          ) : (
            <NoRuns canViewAll={canViewAll} canStartRuns={canStartRuns} hasNothingToRun={runTypes.isEmpty} />
          )}
          tableHeaders={["Run", "Status", "Started · duration", <span className="sr-only">Actions</span>]}
          tableHeaderClassNames={["w-full lg:w-[42%]", "max-lg:hidden lg:w-[31%]", "max-lg:hidden", "w-12"]}
          tableRow={(run) => (
            <RunRow
              key={run.id}
              run={run}
              path={`/data-sets/${dataSetId}/agentic-executions/${run.id}`}
              agentName={agentId !== undefined || isLoadingAgents ? undefined : runAgentName(run, availableAgents)}
              showsStarter={canViewAll}
              onRunAgain={canRunAgain(run) ? () => runAgain(run) : undefined}
              onMenuOpenChange={setIsRowMenuOpen}
            />
          )}
        />
      </TabsContent>

      <NewRunDialog open={isRunAgainOpen} onOpenChange={setIsRunAgainOpen} initial={runToRepeat} />
    </Tabs>
  );
}

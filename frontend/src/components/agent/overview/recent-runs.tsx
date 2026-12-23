import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { statusOf } from "@/components/agentic-executions/runs.ts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { RowLink } from "@/components/util/row-link.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { capitalized } from "@/lib/text.ts";
import { formatAgo } from "@/lib/time.ts";
import { AgenticExecution } from "@/lib/types.ts";
import { NothingYet } from "./nothing-yet.tsx";
import { shortInput } from "./short-input.ts";
import { ViewAllLink } from "./view-all-link.tsx";

function RunRow({ run, path }: { run: AgenticExecution; path: string }) {
  const status = <StatusIndicator {...statusOf(run)} />;
  const when = capitalized(formatAgo(run.started_at));
  return (
    <TableRow className="relative">
      <TableCell className="w-full max-w-0">
        <div className="flex flex-col gap-0.5">
          <RowLink to={path} title={run.execution_name}>{run.execution_name}<span className="sr-only"> #{run.id}</span></RowLink>
          <span className="truncate text-fg-tertiary">{[`Run #${run.id}`, ...shortInput(run.input)].join(" · ")}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-fg-tertiary sm:hidden">{status}{when}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap max-sm:hidden">{status}</TableCell>
      <TableCell className="whitespace-nowrap text-right text-fg-tertiary max-sm:hidden">{when}</TableCell>
    </TableRow>
  );
}

interface RecentRunsProps {
  /** Null when they didn't load. */
  runs: AgenticExecution[] | null;
  onRetry: () => void;
  isRetrying: boolean;
  isOwn: boolean;
  /** Of the list, for this agent. */
  listPath: string;
  pathOf: (run: AgenticExecution) => string;
}

export function RecentRuns({ runs, onRetry, isRetrying, isOwn, listPath, pathOf }: RecentRunsProps) {
  const title = isOwn ? "Your agentic executions" : "Recent agentic executions";
  return (
    <PageSection title={title} action={!!runs?.length && <ViewAllLink to={listPath} what="agentic executions" />}>
      {!runs && <LoadFailed message="These runs didn't load." onRetry={onRetry} isRetrying={isRetrying} />}
      {runs?.length === 0 && <NothingYet>None yet.</NothingYet>}
      {!!runs?.length && (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead>Run</TableHead>
              <TableHead className="max-sm:hidden">Status</TableHead>
              <TableHead className="text-right max-sm:hidden">When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{runs.map((run) => <RunRow key={run.id} run={run} path={pathOf(run)} />)}</TableBody>
        </Table>
      )}
    </PageSection>
  );
}

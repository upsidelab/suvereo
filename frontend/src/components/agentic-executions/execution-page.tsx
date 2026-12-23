import { useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { CopyButton } from "@/components/util/copy-button.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { starterName } from "@/lib/people.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { AgenticExecutionDetail, ExecutionDefinition } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { useOtherActiveRuns } from "./hooks/use-other-active-runs.ts";
import { useRun } from "./hooks/use-run.ts";
import { useRunDefinition } from "./hooks/use-run-definition.ts";
import { InitialRun, NewRunDialog } from "./new-run-dialog.tsx";
import { RunApiRequest } from "./run-api-request.tsx";
import { RunBanner } from "./run-banner.tsx";
import { RunInput } from "./run-input.tsx";
import { RunResult } from "./run-result.tsx";
import { RunSteps } from "./run-steps.tsx";
import { fullTimes, runAgentName, runTitle, statusOf } from "./runs.ts";

const ORIGINS = { panel: " in the panel", api: " through the API" };

function describeStart(run: AgenticExecutionDetail, definition?: ExecutionDefinition): string {
  const verb = run.status === "pending" ? "Queued" : "Started";
  const start = `${verb} by ${starterName(run)}${ORIGINS[run.origin]}.`;
  return [start, definition?.description].filter(Boolean).join(" ");
}

function RunFacts({ run }: { run: AgenticExecutionDetail }) {
  const { availableAgents } = useApplicationContext()!;
  const agentName = runAgentName(run, availableAgents);
  // Hidden where the line wraps, which would leave one hanging at its end.
  const separator = <span aria-hidden="true" className="max-lg:hidden">·</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small text-fg-tertiary">
      <span role="status"><StatusIndicator {...statusOf(run)} /></span>
      {separator}
      {agentName && <Badge className="max-w-60">{agentName}</Badge>}
      <span className="flex items-center gap-1">
        Run <span className="font-medium text-fg-primary">{run.id}</span>
        <CopyButton label="Copy run ID" getText={() => String(run.id)} className="-mx-1 size-6 [&_svg]:size-3.5" />
      </span>
      {separator}
      <span>{fullTimes(run)}</span>
    </div>
  );
}

interface RunDetailsProps {
  dataSetId: number;
  run: AgenticExecutionDetail;
  isUpdateFailing: boolean;
}

function RunDetails({ dataSetId, run, isUpdateFailing }: RunDetailsProps) {
  const { account, availableAgents, hasDataSetPermission } = useApplicationContext()!;
  const canStartRuns = hasDataSetPermission(PERMISSIONS.AGENTIC_EXECUTION.CREATE);
  const canViewAllRuns = hasDataSetPermission(PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL);
  const canReadConversation = canViewAllRuns
    || hasDataSetPermission(PERMISSIONS.CONVERSATION.VIEW_ALL)
    || run.user_email === account?.email;
  const [isStartingAgain, setIsStartingAgain] = useState(false);
  // Taken once, because every update brings a new copy of the run's input.
  const [initial, setInitial] = useState<InitialRun>();
  const { definition, isGone } = useRunDefinition(run, canStartRuns);
  const canRunAgain = canStartRuns && !isGone && run.status !== "in_progress"
    && availableAgents.some(({ id }) => id === run.agent);
  const otherActiveRuns = useOtherActiveRuns(dataSetId, canViewAllRuns && run.status === "pending");
  const conversationPath = canReadConversation && run.has_conversation_messages
    ? `/data-sets/${dataSetId}/chat/${run.conversation}`
    : undefined;

  const startAgain = () => {
    setInitial({
      agentId: run.agent,
      executionKey: run.execution_key,
      input: run.input,
      hadFiles: run.files.length > 0,
    });
    setIsStartingAgain(true);
  };

  return (
    <>
      <PageHeading
        title={runTitle(run)}
        description={describeStart(run, definition)}
        details={<RunFacts run={run} />}
        className="max-sm:flex-col"
      >
        {canRunAgain && (
          <Button variant="outline" onClick={startAgain}>
            <RefreshCwIcon />
            Run again
          </Button>
        )}
      </PageHeading>
      <RunBanner run={run} otherActiveRuns={otherActiveRuns} isUpdateFailing={isUpdateFailing} />
      <div className="flex flex-col gap-10">
        <div className="grid items-start gap-x-6 gap-y-10 lg:grid-cols-2">
          <RunInput input={run.input} files={run.files} schema={definition?.input_schema} />
          <RunSteps run={run} conversationPath={conversationPath} />
        </div>
        {run.status === "finished" && <RunResult result={run.result} />}
        {!isGone && <RunApiRequest run={run} />}
      </div>
      <NewRunDialog open={isStartingAgain} onOpenChange={setIsStartingAgain} initial={initial} />
    </>
  );
}

function RunSkeleton() {
  return (
    <div role="status" aria-label="Loading the run">
      <Skeleton className="mb-3 h-8 w-64" />
      <Skeleton className="mb-3 h-4 w-96 max-w-full" />
      <Skeleton className="mb-12 h-4 w-80 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-tray" />
        <Skeleton className="h-64 rounded-tray" />
      </div>
    </div>
  );
}

export interface ExecutionPageProps {
  dataSetId: number;
  executionId: number;
}

export function ExecutionPage({ dataSetId, executionId }: ExecutionPageProps) {
  const { run, isNotFound, hasFailed, retry } = useRun(dataSetId, executionId);
  useBreadcrumbs(
    "workspace",
    { label: "Agentic executions", to: `/data-sets/${dataSetId}/agentic-executions` },
    { label: run ? runTitle(run) : `Run #${executionId}` },
  );

  if (isNotFound) {
    return <NotFound />;
  }

  return (
    <PageMain>
      {run && <RunDetails dataSetId={dataSetId} run={run} isUpdateFailing={hasFailed} />}
      {!run && !hasFailed && <RunSkeleton />}
      {!run && hasFailed && (
        <EmptyState title="This run didn't load" description="Something went wrong on the way. Try again in a moment.">
          <Button variant="outline" onClick={retry}>Try again</Button>
        </EmptyState>
      )}
    </PageMain>
  );
}

import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { DOCS_URL } from "@/lib/links.ts";

interface NoRunsProps {
  canViewAll: boolean;
  canStartRuns: boolean;
  /** No agent of the workspace has run types. */
  hasNothingToRun: boolean;
}

function descriptionOf({ canViewAll, canStartRuns, hasNothingToRun }: NoRunsProps): string {
  if (hasNothingToRun) {
    return "No agent in this workspace has run types, so there is nothing to start. Run types come with an agent's plugin.";
  }
  const fromTheApi = "Other systems start runs through the API with a service account's key.";
  if (!canViewAll) {
    return `${canStartRuns ? "Start one to try an agent." : fromTheApi} You see only the runs you start.`;
  }
  return canStartRuns ? `${fromTheApi} You can also start one here to try an agent.` : fromTheApi;
}

export function NoRuns(props: NoRunsProps) {
  return (
    <EmptyState
      illustration="no-runs"
      title={props.canViewAll ? "No agentic executions yet" : "You haven't started any runs yet"}
      description={descriptionOf(props)}
    >
      <Button variant="outline" asChild>
        <a href={`${DOCS_URL}/connect/agentic-execution-via-api`} target="_blank" rel="noreferrer">
          <BookOpen aria-hidden="true" />How to start a run from the API
        </a>
      </Button>
    </EmptyState>
  );
}

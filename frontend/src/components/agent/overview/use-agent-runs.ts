import { useMemo } from "react";
import { loadDefinitions } from "@/components/agentic-executions/run-types.ts";
import { useAnswer } from "@/hooks/use-answer.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);

interface AgentRunsOptions {
  canSeeRuns: boolean;
  /** People who can't start runs aren't told what can be run. */
  canSeeDefinitions: boolean;
}

/** The newest runs of an agent, what can be run, and whether the runs are worth a place on its page: when it has or can have any. */
export function useAgentRuns(agentId: number, { canSeeRuns, canSeeDefinitions }: AgentRunsOptions) {
  const askRuns = useMemo(() => (canSeeRuns ? () => api.agenticExecutions().list({ agentId }) : null), [agentId, canSeeRuns]);
  const askDefinitions = useMemo(() => (canSeeDefinitions ? () => loadDefinitions(agentId) : null), [agentId, canSeeDefinitions]);
  const runs = useAnswer(askRuns);
  const definitions = useAnswer(askDefinitions);

  const canHaveRuns = !!runs.value?.count || (definitions.value ? definitions.value.length > 0 : runs.hasFailed);
  return { runs, definitions, isLoading: runs.isLoading || definitions.isLoading, showsRuns: canSeeRuns && canHaveRuns };
}

import { useEffect, useState } from "react";
import { loadDefinitions } from "@/components/agentic-executions/run-types.ts";
import { ApiError } from "@/lib/api-error.ts";
import { AgenticExecution, ExecutionDefinition } from "@/lib/types.ts";

export interface RunDefinition {
  definition?: ExecutionDefinition;
  /** The agent is deleted, or no longer offers this kind of run. */
  isGone: boolean;
}

/** What a run was started from. The server tells only people who can start runs. */
export function useRunDefinition(run: Pick<AgenticExecution, "agent" | "execution_key">, isEnabled: boolean): RunDefinition {
  const [answer, setAnswer] = useState<RunDefinition>({ isGone: false });
  const { agent, execution_key: key } = run;

  useEffect(() => {
    if (!isEnabled) return;
    let isCurrent = true;
    loadDefinitions(agent)
      .then((definitions) => definitions.find((definition) => definition.key === key))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.response.status === 404) return undefined;
        throw error;
      })
      .then((definition) => isCurrent && setAnswer({ definition, isGone: !definition }))
      .catch((error: unknown) => console.error("Failed to load the run's definition:", error));
    return () => {
      isCurrent = false;
    };
  }, [agent, key, isEnabled]);

  return answer;
}

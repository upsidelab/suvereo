import { useEffect, useMemo, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Agent, ExecutionDefinition } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface AgentRunTypes {
  agent: Agent;
  /** Empty when the agent can't be run. */
  definitions: ExecutionDefinition[];
}

export interface RunTypes {
  isLoading: boolean;
  /** Some agents didn't answer; `agents` holds the others. */
  hasFailed: boolean;
  retry: () => void;
  /** The current workspace's agents, in the order of the agents list. */
  agents: AgentRunTypes[];
  /** Every agent answered, and none can be run. */
  isEmpty: boolean;
}

const requests = new Map<number, Promise<ExecutionDefinition[]>>();

/** Asks once per agent, because its run types come with its plugin. */
export function loadDefinitions(agentId: number): Promise<ExecutionDefinition[]> {
  let request = requests.get(agentId);
  if (!request) {
    request = api.agenticExecutions().getDefinitions(agentId).catch((error: unknown) => {
      requests.delete(agentId);
      throw error;
    });
    requests.set(agentId, request);
  }
  return request;
}

/** What can be run in the current workspace. Enable it only for people who can start runs. */
export function useRunTypes(enabled: boolean): RunTypes {
  const { availableAgents, isLoadingAgents } = useApplicationContext()!;
  const [answer, setAnswer] = useState<{ for: Agent[]; agents: AgentRunTypes[]; hasFailed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || isLoadingAgents) return;
    let isCurrent = true;
    Promise.allSettled(availableAgents.map(({ id }) => loadDefinitions(id))).then((results) => {
      if (!isCurrent) return;
      setAnswer({
        for: availableAgents,
        agents: results.flatMap((result, index) =>
          result.status === "fulfilled" ? [{ agent: availableAgents[index], definitions: result.value }] : []),
        hasFailed: results.some(({ status }) => status === "rejected"),
      });
    });
    return () => {
      isCurrent = false;
    };
  }, [enabled, isLoadingAgents, availableAgents, attempt]);

  // The previous workspace's answer stays in state until the next one arrives.
  const current = answer?.for === availableAgents ? answer : null;

  return useMemo(() => ({
    isLoading: enabled && current === null,
    hasFailed: current?.hasFailed ?? false,
    agents: current?.agents ?? [],
    isEmpty: current !== null && !current.hasFailed && current.agents.every(({ definitions }) => definitions.length === 0),
    retry: () => {
      setAnswer(null);
      setAttempt((previous) => previous + 1);
    },
  }), [enabled, current]);
}

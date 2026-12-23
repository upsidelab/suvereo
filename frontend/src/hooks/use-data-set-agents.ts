import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { ApplicationContextValue } from "@/lib/application-context.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgentDetails, ListedAgent } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);
const NO_AGENTS: ListedAgent[] = [];
// On a full load the agents can be there before the page that lists them, which waits for the account.
const JUST_LOADED_MS = 3000;

interface AgentsRequest {
  /** Brings why the agents didn't load, or null. */
  answer: Promise<unknown>;
  /** By `performance.now()`; undefined while it runs. */
  loadedAt?: number;
  /** A page that lists the agents has used it. */
  isUsed?: boolean;
}

type DataSetAgents = Pick<
  ApplicationContextValue,
  "availableAgents" | "corruptedAgents" | "isLoadingAgents" | "refetchAgents" | "putAgent" | "removeAgent"
>;

/** The agents of a data set, kept for when one comes back to it. Null when there is none, or its agents can't be read. */
export function useDataSetAgents(dataSetId: number | null): DataSetAgents {
  /** Null when they never loaded. */
  const [agentsByDataSet, setAgentsByDataSet] = useState<Record<number, ListedAgent[] | null>>({});
  const requests = useRef<Record<number, AgentsRequest>>({});
  const agents = dataSetId === null ? null : agentsByDataSet[dataSetId];

  const ask = useCallback((): Promise<unknown> => {
    if (dataSetId === null) return Promise.resolve(null);

    const load = async (): Promise<unknown> => {
      let loaded: ListedAgent[] | null = null;
      let failure: unknown = null;
      try {
        loaded = await api.agents().getDatasetAvailableAgents(dataSetId);
      } catch (error) {
        console.error("Failed to load agents:", error);
        failure = error;
      }
      // An older answer could bring back an agent that was deleted since.
      const newest = requests.current[dataSetId];
      if (newest !== request) return newest?.answer;
      if (loaded) request.loadedAt = performance.now();
      else delete requests.current[dataSetId];
      setAgentsByDataSet((previous) => ({ ...previous, [dataSetId]: loaded ?? previous[dataSetId] ?? null }));
      return failure;
    };
    const request: AgentsRequest = { answer: load() };
    requests.current[dataSetId] = request;
    return request.answer;
  }, [dataSetId]);

  const refetchAgents = useCallback(() => {
    const last = dataSetId === null ? undefined : requests.current[dataSetId];
    const isFresh = last && (last.loadedAt === undefined || (!last.isUsed && performance.now() - last.loadedAt < JUST_LOADED_MS));
    const answer = isFresh ? last.answer : ask();
    if (dataSetId !== null) requests.current[dataSetId].isUsed = true;
    return answer;
  }, [dataSetId, ask]);

  // Also when one comes back, for what others have changed since.
  useEffect(() => {
    const last = dataSetId === null ? undefined : requests.current[dataSetId];
    const isRunning = last && last.loadedAt === undefined;
    if (!isRunning) void ask();
  }, [dataSetId, ask]);

  const change = useCallback((changed: (before: ListedAgent[]) => ListedAgent[]) => {
    if (dataSetId === null) return;
    setAgentsByDataSet((previous) => {
      const before = previous[dataSetId];
      return before ? { ...previous, [dataSetId]: changed(before) } : previous;
    });
    void ask();
  }, [dataSetId, ask]);

  const putAgent = useCallback((agent: AgentDetails) => change((before) => {
    const listed = before.find(({ id }) => id === agent.id);
    const next: ListedAgent = { deleted_at: null, last_activity_at: null, ...listed, ...agent, corrupted: false };
    return listed ? before.map((other) => (other === listed ? next : other)) : [...before, next];
  }), [change]);

  const removeAgent = useCallback((agentId: number) => change((before) => before.filter(({ id }) => id !== agentId)), [change]);

  const { availableAgents, corruptedAgents } = useMemo(() => ({
    availableAgents: (agents ?? NO_AGENTS).filter(({ corrupted }) => !corrupted),
    corruptedAgents: (agents ?? NO_AGENTS).filter(({ corrupted }) => corrupted),
  }), [agents]);

  return { availableAgents, corruptedAgents, isLoadingAgents: agents === undefined, refetchAgents, putAgent, removeAgent };
}

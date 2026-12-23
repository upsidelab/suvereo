import { useCallback, useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgentDetails } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

/** An agent of this workspace. */
export function useAgent(dataSetId: number, agentId: number) {
  const [agent, setAgent] = useState<AgentDetails | null>(null);
  const [failure, setFailure] = useState<"not-found" | "not-loaded" | null>(null);

  const load = useCallback(() => {
    setFailure(null);
    api.agents().getAgentById(agentId).then(
      (loaded) => (loaded.dataset === dataSetId ? setAgent(loaded) : setFailure("not-found")),
      (error) => setFailure(error instanceof ApiError && [403, 404].includes(error.response.status) ? "not-found" : "not-loaded"),
    );
  }, [dataSetId, agentId]);

  useEffect(load, [load]);

  return { agent, setAgent, isNotFound: failure === "not-found", hasFailed: failure === "not-loaded", retry: load };
}

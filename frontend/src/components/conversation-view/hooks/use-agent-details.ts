import { useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import type { AgentDetails } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

/** Undefined until they load. When they don't, the chat works without what they add. */
export function useAgentDetails(agentId: number | undefined): AgentDetails | undefined {
  const [details, setDetails] = useState<AgentDetails>();

  useEffect(() => {
    setDetails(undefined);
    if (agentId === undefined) return;

    let isCurrent = true;
    api.agents().getAgentById(agentId).then(
      (loaded) => isCurrent && setDetails(loaded),
      (error) => console.error("Failed to load agent details:", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [agentId]);

  return details;
}

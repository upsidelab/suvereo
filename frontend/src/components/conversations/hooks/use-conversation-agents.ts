import { useCallback, useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { ConversationAgent } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

/** The agents to filter by. `agents` is undefined until they load. */
export function useConversationAgents(dataSetId: number) {
  const [agents, setAgents] = useState<ConversationAgent[]>();
  const [hasFailed, setHasFailed] = useState(false);

  const load = useCallback(async () => {
    setHasFailed(false);
    try {
      setAgents(await api.conversations().getConversationAgents(dataSetId));
    } catch (error) {
      console.error("Failed to load the agents to filter by:", error);
      setHasFailed(true);
    }
  }, [dataSetId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { agents, hasFailed, retry: load };
}

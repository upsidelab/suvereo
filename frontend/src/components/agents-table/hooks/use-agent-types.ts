import { useMemo } from "react";
import { useAnswer } from "@/hooks/use-answer.ts";
import { ApiClient } from "@/lib/api.ts";
import { AgentChoice } from "@/lib/api/agents.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);
const NO_TYPES: AgentChoice[] = [];

export interface AgentTypes {
  types: AgentChoice[];
  isLoading: boolean;
  isRetrying: boolean;
  hasFailed: boolean;
  retry: () => void;
}

/** The types that installed plugins bring. Only people who can add or change agents may ask for them. */
export function useAgentTypes(isAllowed: boolean): AgentTypes {
  const ask = useMemo(() => (isAllowed ? () => api.agents().getAvailableAgentTypes() : null), [isAllowed]);
  const { value, ...state } = useAnswer(ask);
  return { ...state, types: value ?? NO_TYPES };
}

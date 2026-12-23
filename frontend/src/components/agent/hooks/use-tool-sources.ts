import { useMemo } from "react";
import { useAnswer } from "@/hooks/use-answer.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { ToolProvidingIntegrationOption } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface ToolSources {
  options: ToolProvidingIntegrationOption[];
  /** Until the first answer. */
  isLoading: boolean;
  isRetrying: boolean;
  hasFailed: boolean;
  reload: () => void;
}

/** The integrations of a workspace whose tools an agent can use. */
export function useToolSources(dataSetId: number): ToolSources {
  const ask = useMemo(() => () => api.agents().getToolProvidingIntegrations(dataSetId), [dataSetId]);
  const { value, retry, ...state } = useAnswer(ask);
  return { ...state, options: value ?? [], reload: retry };
}

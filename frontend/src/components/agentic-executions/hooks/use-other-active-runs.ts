import { useCallback, useState } from "react";
import { ACTIVE_STATUSES } from "@/components/agentic-executions/runs.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { usePolling } from "./use-polling.ts";

const api = new ApiClient(authenticationProviderInstance);

/** How many runs of the workspace, besides one that waits, are waiting or running. Null until known. */
export function useOtherActiveRuns(dataSetId: number, isEnabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!isEnabled) return false;
    try {
      const active = await api.agenticExecutions().list({ datasetId: dataSetId, statuses: ACTIVE_STATUSES });
      setCount(Math.max(0, active.count - 1));
    } catch (error) {
      console.error("Failed to count the active runs:", error);
    }
    return true;
  }, [dataSetId, isEnabled]);

  usePolling(load);
  return count;
}

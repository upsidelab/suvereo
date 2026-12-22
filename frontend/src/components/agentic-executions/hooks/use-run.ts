import { useCallback, useRef, useState } from "react";
import { isActive } from "@/components/agentic-executions/runs.ts";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";
import { usePolling } from "./use-polling.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface LoadedRun {
  /** Null until it loads. Stays when a later update fails. */
  run: AgenticExecutionDetail | null;
  isNotFound: boolean;
  /** The last request failed. */
  hasFailed: boolean;
  retry: () => void;
}

/** A run of this workspace, updated until it ends. */
export function useRun(dataSetId: number, executionId: number): LoadedRun {
  const [run, setRun] = useState<AgenticExecutionDetail | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const hasLoaded = useRef(false);

  const load = useCallback(async () => {
    try {
      const loaded = await api.agenticExecutions().get(executionId);
      if (loaded.dataset_id !== dataSetId) {
        setIsNotFound(true);
        return false;
      }
      hasLoaded.current = true;
      setRun(loaded);
      setHasFailed(false);
      return isActive(loaded);
    } catch (error) {
      if (error instanceof ApiError && [403, 404].includes(error.response.status)) {
        setIsNotFound(true);
        return false;
      }
      setHasFailed(true);
      return hasLoaded.current;
    }
  }, [dataSetId, executionId]);

  const restart = usePolling(load);
  const retry = () => {
    setHasFailed(false);
    restart();
  };

  return { run, isNotFound, hasFailed, retry };
}

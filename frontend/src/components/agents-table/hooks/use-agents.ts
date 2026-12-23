import { useCallback, useEffect, useMemo, useState } from "react";
import { isDenied } from "@/lib/api-error.ts";
import { ListedAgent } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export type ListStatus = "loading" | "ready" | "failed" | "denied";

/** The agents of the current workspace, which the whole app shares, asked for again on each visit. */
export function useAgents() {
  const { availableAgents, corruptedAgents, isLoadingAgents, refetchAgents } = useApplicationContext()!;
  const [answered, setAnswered] = useState<ListStatus>("loading");

  const load = useCallback(async () => {
    setAnswered("loading");
    const error = await refetchAgents();
    setAnswered(error ? (isDenied(error) ? "denied" : "failed") : "ready");
  }, [refetchAgents]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Those with a problem first. */
  const agents = useMemo<ListedAgent[]>(() => [...corruptedAgents, ...availableAgents], [corruptedAgents, availableAgents]);

  return { status: isLoadingAgents ? "loading" : answered, agents, retry: load };
}

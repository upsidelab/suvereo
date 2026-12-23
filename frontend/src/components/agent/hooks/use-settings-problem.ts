import { useMemo } from "react";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { findSettingsProblem, SettingsProblem } from "../settings-problem.ts";

export function useSettingsProblem(agent: AgentDetails | null): SettingsProblem | null {
  const { corruptedAgents } = useApplicationContext()!;
  const isRefused = corruptedAgents.some(({ id }) => id === agent?.id);
  return useMemo(() => agent && findSettingsProblem(agent, isRefused), [agent, isRefused]);
}

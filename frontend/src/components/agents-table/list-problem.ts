import { SettingsProblem } from "@/components/agent/settings-problem.ts";
import { ListedAgent } from "@/lib/types.ts";
import { AgentTypes } from "./hooks/use-agent-types.ts";

/** What can be told without an agent's settings. */
export interface ListProblem {
  kind: Extract<SettingsProblem["kind"], "plugin-missing" | "unknown">;
  /** Until the installed types load. */
  isUncertain: boolean;
}

export function problemOf({ corrupted, agent_type }: ListedAgent, { types, isLoading, hasFailed }: AgentTypes): ListProblem | null {
  if (!corrupted) return null;
  const isTypeKnown = isLoading || hasFailed || types.some(({ key }) => key === agent_type);
  return { kind: isTypeKnown ? "unknown" : "plugin-missing", isUncertain: isLoading };
}

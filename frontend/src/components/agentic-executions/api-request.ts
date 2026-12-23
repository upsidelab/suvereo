import { isLossy } from "@/lib/json-schema.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";

/** The HTTP request that starts a run. */
export function apiRequest({ agent, execution_key, input }: Pick<AgenticExecutionDetail, "agent" | "execution_key" | "input">): string {
  const url = new URL(`${import.meta.env.VITE_API_BASE}/api/agents/${agent}/agentic-executions/`, window.location.origin);
  return [
    `POST ${url}`,
    "Content-Type: application/json",
    "Authorization: Token <API_TOKEN>",
    "",
    JSON.stringify({ execution_key, input }, (_, value) => (isLossy(value) ? "<LONG_NUMBER>" : value), 2),
  ].join("\n");
}

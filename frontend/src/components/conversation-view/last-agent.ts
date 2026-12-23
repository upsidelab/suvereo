import { readStored, writeStored } from "@/lib/storage.ts";
import type { Agent } from "@/lib/types.ts";

const keyOf = (dataSetId: number) => `suvereo.last-agent-${dataSetId}`;

/** The agent the person last wrote to in this workspace, or the first one. */
export function lastAgent(dataSetId: number, agents: Agent[]): Agent | undefined {
  const lastId = readStored(keyOf(dataSetId));
  return agents.find(({ id }) => String(id) === lastId) ?? agents[0];
}

export function rememberAgent(dataSetId: number, agentId: number): void {
  writeStored(keyOf(dataSetId), String(agentId));
}

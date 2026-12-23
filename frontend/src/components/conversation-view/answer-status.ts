import { readableToolName } from "@/lib/tool-name.ts";
import type { ConnectionState } from "./chat-connection.ts";
import type { Turn } from "./turns.ts";

/** What the agent is doing about a question, in a few words. */
export function describeProgress(turn: Turn, connection: ConnectionState): string {
  if (connection === "reconnecting") return "Reconnecting...";
  const { toolName } = turn.steps[turn.steps.length - 1] ?? {};
  return toolName ? readableToolName(toolName) : "Thinking...";
}

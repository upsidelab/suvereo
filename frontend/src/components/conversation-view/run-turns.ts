import type { AgenticExecutionStep } from "@/lib/types.ts";
import type { Turn } from "./turns.ts";

/**
 * The steps of a run know their tools, which the saved conversation doesn't. They don't say which question they
 * belong to, so they are only used for a run with one.
 */
export function withRunSteps(turns: Turn[], runSteps: AgenticExecutionStep[]): Turn[] {
  const [turn, ...others] = turns;
  if (!turn || others.length > 0 || runSteps.length < turn.steps.length) return turns;
  return [{ ...turn, steps: runSteps.map(({ tool_name, text }) => ({ toolName: tool_name, words: text.trim() })) }];
}

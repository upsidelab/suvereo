import { isActive } from "@/components/agentic-executions/runs.ts";
import { AgenticExecution, PaginatedResult } from "@/lib/types.ts";

const WORTH_SAYING = 3;

export interface FailureStreak {
  count: number;
  /** Older runs, which weren't read, may have failed too. */
  isAtLeast: boolean;
  latest: AgenticExecution;
}

const hasBroken = ({ status, failure_code }: AgenticExecution) => status === "failed" && failure_code === "runtime_error";

/** The runtime errors since the last run that ended in any other way, from the newest page of runs. */
export function failureStreak({ results, count }: PaginatedResult<AgenticExecution>): FailureStreak | null {
  const ended = results.filter((run) => !isActive(run));
  const lastOther = ended.findIndex((run) => !hasBroken(run));
  const length = lastOther === -1 ? ended.length : lastOther;
  if (length < WORTH_SAYING) return null;
  return { count: length, isAtLeast: lastOther === -1 && count > results.length, latest: ended[0] };
}

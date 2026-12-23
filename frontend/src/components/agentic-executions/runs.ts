import { StatusIndicatorProps } from "@/components/util/status-indicator.tsx";
import { displayName } from "@/lib/people.ts";
import { capitalized } from "@/lib/text.ts";
import { formatAgo, formatDayAndTime, formatDuration, formatElapsed, secondsSince } from "@/lib/time.ts";
import { Agent, AgenticExecution, AgenticExecutionStatus } from "@/lib/types.ts";

export const RUN_STATUSES: AgenticExecutionStatus[] = ["pending", "in_progress", "finished", "failed"];
/** Waiting to start, or running. */
export const ACTIVE_STATUSES: AgenticExecutionStatus[] = ["pending", "in_progress"];

export const isActive = (run: Pick<AgenticExecution, "status">) => ACTIVE_STATUSES.includes(run.status);

export interface RunFailure {
  /** The agent ended the run with a code of its plugin, which is a normal outcome. */
  isStoppedByAgent: boolean;
  /** A sentence for the run's page, above the explanation as stored. */
  title: string;
  /** One line for a list. */
  reason: string;
}

type FailedRun = Pick<AgenticExecution, "status" | "failure_code" | "failure_explanation">;

// ExecutionFailureCode in suvereo-common; any other code comes from a plugin.
const TECHNICAL_FAILURES: Record<string, { title: string; reason: string }> = {
  runtime_error: { title: "This run failed with a runtime error", reason: "Runtime error" },
  max_retries_exceeded: {
    title: "The agent couldn't produce a valid result",
    reason: "No valid result after several tries",
  },
  validation_failed: { title: "The result didn't pass its checks", reason: "The result didn't pass its checks" },
  unknown: { title: "This run failed", reason: "No reason given" },
};

/** Null unless the run failed. */
export function failureOf(run: FailedRun): RunFailure | null {
  if (run.status !== "failed") return null;
  const code = run.failure_code || "unknown";
  const explanation = run.failure_explanation?.trim();
  const technical = TECHNICAL_FAILURES[code];

  if (!technical) {
    return {
      isStoppedByAgent: true,
      title: "The agent stopped this run",
      reason: explanation || capitalized(code.replace(/[_-]+/g, " ")),
    };
  }
  if (code === "runtime_error") {
    // Stored as "LookupError: patient record not found".
    const message = explanation?.replace(/^\w+:\s*/, "");
    return { isStoppedByAgent: false, title: technical.title, reason: [technical.reason, message].filter(Boolean).join(": ") };
  }
  return { isStoppedByAgent: false, title: technical.title, reason: explanation || technical.reason };
}

export function statusOf(run: FailedRun): Pick<StatusIndicatorProps, "status" | "label"> {
  switch (run.status) {
    case "pending":
      return { status: "warning", label: "Waiting to start" };
    case "in_progress":
      return { status: "info", label: "Running" };
    case "finished":
      return { status: "success", label: "Finished" };
    case "failed":
      return failureOf(run)?.isStoppedByAgent
        ? { status: "neutral", label: "Stopped by the agent" }
        : { status: "danger", label: "Failed" };
  }
}

/** "Patient review #15" */
export const runTitle = (run: Pick<AgenticExecution, "execution_name" | "id">) => `${run.execution_name} #${run.id}`;

/** Undefined when the agent is deleted, or the person may not see the agents. */
export const runAgentName = (run: Pick<AgenticExecution, "agent">, agents: Agent[]) =>
  agents.find((agent) => agent.id === run.agent)?.name;

/** A service account's email is its name at a domain nobody writes to. */
export function starterName(
  run: Pick<AgenticExecution, "origin" | "user_email" | "user_first_name" | "user_last_name">,
): string {
  if (run.origin === "api") return run.user_email.split("@")[0];
  return displayName({ firstName: run.user_first_name, lastName: run.user_last_name, email: run.user_email });
}

type RunTimes = Pick<AgenticExecution, "status" | "started_at" | "duration_seconds">;

/** For a list: "Queued 12 min ago", "1 min ago", "40 min ago · 41 s" */
export function shortTimes(run: RunTimes): string {
  const ago = formatAgo(run.started_at);
  if (run.status === "pending") return `Queued ${ago}`;
  if (run.duration_seconds === null) return capitalized(ago);
  return `${capitalized(ago)} · ${formatDuration(run.duration_seconds)}`;
}

/** For the run's page: "Queued today, 09:40 · waiting 12 min", "Started today, 09:12 · took 41 s" */
export function fullTimes(run: RunTimes): string {
  const time = formatDayAndTime(run.started_at);
  if (run.status === "pending") return `Queued ${time} · waiting ${formatElapsed(run.started_at)}`;
  if (run.duration_seconds !== null) return `Started ${time} · took ${formatDuration(run.duration_seconds)}`;
  // started_at is when the run was submitted, so this includes its wait.
  return `Started ${time} · ${formatDuration(secondsSince(run.started_at))} so far`;
}

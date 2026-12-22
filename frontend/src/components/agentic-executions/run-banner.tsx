import { CircleAlertIcon, ClockIcon, InfoIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { plural } from "@/lib/text.ts";
import { formatElapsed } from "@/lib/time.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";
import { failureOf } from "./runs.ts";

function describeOthers(count: number): string {
  if (count === 0) return "No other runs in this workspace are waiting or running.";
  return `${plural(count, "other run in this workspace is", "other runs in this workspace are")} waiting or running.`;
}

export interface RunBannerProps {
  run: AgenticExecutionDetail;
  /** Null when it isn't known, or the person can't see everyone's runs. */
  otherActiveRuns: number | null;
  isUpdateFailing: boolean;
}

export function RunBanner({ run, otherActiveRuns, isUpdateFailing }: RunBannerProps) {
  const failure = failureOf(run);
  const updates = isUpdateFailing
    ? "The latest update didn't arrive. Trying again."
    : "This page updates by itself.";

  if (failure) {
    const explanation = run.failure_explanation || (failure.reason === failure.title ? "" : failure.reason);
    return (
      <Alert status={failure.isStoppedByAgent ? "neutral" : "danger"} className="mb-10">
        {failure.isStoppedByAgent ? <InfoIcon /> : <CircleAlertIcon />}
        <AlertTitle>{failure.title}</AlertTitle>
        {explanation && (
          <AlertDescription className="whitespace-pre-line [overflow-wrap:anywhere]">{explanation}</AlertDescription>
        )}
      </Alert>
    );
  }

  if (run.status === "pending") {
    return (
      <Alert role="note" status="warning" className="mb-10">
        <ClockIcon />
        <AlertTitle>Waiting to start for {formatElapsed(run.started_at)}</AlertTitle>
        <AlertDescription>
          {[otherActiveRuns !== null && describeOthers(otherActiveRuns), updates].filter(Boolean).join(" ")}
        </AlertDescription>
      </Alert>
    );
  }

  if (run.status === "in_progress") {
    return (
      <Alert role="note" status="info" className="mb-10">
        <InfoIcon />
        <AlertTitle>The agent is working on this run</AlertTitle>
        <AlertDescription>
          {[run.steps.length > 0 && `${plural(run.steps.length, "step")} so far.`, updates].filter(Boolean).join(" ")}
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}

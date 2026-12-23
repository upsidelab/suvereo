import { CircleAlertIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { failureOf } from "@/components/agentic-executions/runs.ts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { formatAgo } from "@/lib/time.ts";
import { FailureStreak } from "./failure-streak.ts";

interface FailingRunsAlertProps {
  streak: FailureStreak;
  /** The person sees only the runs they started. */
  isOwn: boolean;
  path: string;
}

export function FailingRunsAlert({ streak: { count, isAtLeast, latest }, isOwn, path }: FailingRunsAlertProps) {
  const reason = failureOf(latest)?.reason.replace(/[.\s]+$/, "");
  return (
    <Alert status="danger">
      <CircleAlertIcon />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60 [overflow-wrap:anywhere]">
          <AlertTitle>
            {isAtLeast && "At least "}{count} {isOwn ? "of your agentic executions" : "agentic executions"} failed in a row
          </AlertTitle>
          <AlertDescription className="line-clamp-4">
            {reason}. The last one failed {formatAgo(latest.finished_at ?? latest.started_at)}.
          </AlertDescription>
        </div>
        <Button variant="outline" size="sm" asChild><Link to={path}>View runs</Link></Button>
      </div>
    </Alert>
  );
}

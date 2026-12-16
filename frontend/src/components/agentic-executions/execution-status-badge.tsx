import { AgenticExecution } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";

const STATUS_STYLES: Record<AgenticExecution["status"], string> = {
  pending: "bg-muted text-muted-foreground",
  in_progress: "bg-status-info-subtle text-status-info-text",
  finished: "bg-status-success-subtle text-status-success-text",
  failed: "bg-status-danger-subtle text-status-danger-text",
};

const STATUS_LABELS: Record<AgenticExecution["status"], string> = {
  pending: "Pending",
  in_progress: "In progress",
  finished: "Finished",
  failed: "Failed",
};

interface ExecutionStatusBadgeProps {
  status: AgenticExecution["status"];
}

export function ExecutionStatusBadge({ status }: ExecutionStatusBadgeProps) {
  return (
    <span className={cn("inline-flex items-center rounded-md px-2 py-1 text-xs font-medium", STATUS_STYLES[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}

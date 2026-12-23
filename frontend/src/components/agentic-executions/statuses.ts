import { AgenticExecution } from "@/lib/types.ts";
import { StatusIndicatorProps } from "@/components/util/status-indicator.tsx";

export const EXECUTION_STATUS: Record<AgenticExecution["status"], Pick<StatusIndicatorProps, "status" | "label">> = {
  pending: { status: "neutral", label: "Pending" },
  in_progress: { status: "info", label: "In progress" },
  finished: { status: "success", label: "Finished" },
  failed: { status: "danger", label: "Failed" },
};

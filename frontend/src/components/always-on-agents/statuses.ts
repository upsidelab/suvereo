import { AlwaysOnEventStatus, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { StatusIndicatorProps } from "@/components/util/status-indicator.tsx";

type Status = Pick<StatusIndicatorProps, "status" | "label">;

export const INSTANCE_STATUS: Record<AlwaysOnInstanceStatus, Status> = {
  running: { status: "success", label: "Running" },
  paused: { status: "warning", label: "Paused" },
  terminated: { status: "neutral", label: "Terminated" },
};

export const EVENT_STATUS: Record<AlwaysOnEventStatus, Status> = {
  pending: { status: "neutral", label: "Pending" },
  in_progress: { status: "info", label: "In progress" },
  finished: { status: "success", label: "Finished" },
  failed: { status: "danger", label: "Failed" },
};

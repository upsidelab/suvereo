import { AlwaysOnEventStatus, AlwaysOnInstanceStatus } from "@/lib/types.ts";

export const INSTANCE_STYLES: Record<AlwaysOnInstanceStatus, [string, string]> = {
  running: ["Running", "bg-status-success-subtle text-status-success-text"],
  paused: ["Paused", "bg-status-warning-subtle text-status-warning-text"],
  terminated: ["Terminated", "bg-muted text-muted-foreground"],
};

export const EVENT_STYLES: Record<AlwaysOnEventStatus, [string, string]> = {
  pending: ["Pending", "bg-muted text-muted-foreground"],
  in_progress: ["In progress", "bg-status-info-subtle text-status-info-text"],
  finished: ["Finished", "bg-status-success-subtle text-status-success-text"],
  failed: ["Failed", "bg-status-danger-subtle text-status-danger-text"],
};

export const INSTANCE_STATUS_LABELS = Object.fromEntries(
  Object.entries(INSTANCE_STYLES).map(([k, [label]]) => [k, label])
) as Record<AlwaysOnInstanceStatus, string>;

export const EVENT_STATUS_LABELS = Object.fromEntries(
  Object.entries(EVENT_STYLES).map(([k, [label]]) => [k, label])
) as Record<AlwaysOnEventStatus, string>;


import { AlwaysOnEventStatus, AlwaysOnInstanceStatus } from "@/lib/types.ts";

export const INSTANCE_STYLES: Record<AlwaysOnInstanceStatus, [string, string]> = {
  running: ["Running", "bg-green-100 text-green-700"],
  paused: ["Paused", "bg-amber-100 text-amber-700"],
  terminated: ["Terminated", "bg-muted text-muted-foreground"],
};

export const EVENT_STYLES: Record<AlwaysOnEventStatus, [string, string]> = {
  pending: ["Pending", "bg-muted text-muted-foreground"],
  in_progress: ["In progress", "bg-blue-100 text-blue-700"],
  finished: ["Finished", "bg-green-100 text-green-700"],
  failed: ["Failed", "bg-red-100 text-red-700"],
};

export const INSTANCE_STATUS_LABELS = Object.fromEntries(
  Object.entries(INSTANCE_STYLES).map(([k, [label]]) => [k, label])
) as Record<AlwaysOnInstanceStatus, string>;

export const EVENT_STATUS_LABELS = Object.fromEntries(
  Object.entries(EVENT_STYLES).map(([k, [label]]) => [k, label])
) as Record<AlwaysOnEventStatus, string>;


import { AlwaysOnEventStatus, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";
import { EVENT_STYLES, INSTANCE_STYLES } from "@/components/always-on-agents/status-styles.ts";

const BADGE = "inline-flex items-center rounded-md px-2 py-1 text-xs font-medium";

export function InstanceStatusBadge({ status }: { status: AlwaysOnInstanceStatus }) {
  const [label, style] = INSTANCE_STYLES[status];
  return <span className={cn(BADGE, style)}>{label}</span>;
}

export function EventStatusBadge({ status }: { status: AlwaysOnEventStatus }) {
  const [label, style] = EVENT_STYLES[status];
  return <span className={cn(BADGE, style)}>{label}</span>;
}

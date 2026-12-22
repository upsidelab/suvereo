import { cn } from "@/lib/utils.ts";

export type StatusTone = "success" | "info" | "warning" | "danger" | "neutral";

const DOT: Record<StatusTone, string> = {
  success: "bg-status-success-dot ring-[3px] ring-status-success-halo",
  info: "bg-status-info-dot ring-[3px] ring-status-info-halo",
  warning: "bg-status-warning-dot ring-[3px] ring-status-warning-halo",
  danger: "bg-status-danger-dot ring-[3px] ring-status-danger-halo",
  neutral: "bg-icon",
};

export interface StatusIndicatorProps {
  status: StatusTone;
  label: string;
  detail?: string;
  className?: string;
}

export function StatusIndicator({ status, label, detail, className }: StatusIndicatorProps) {
  return (
    <span className={cn("inline-flex min-w-0 max-w-full flex-col gap-0.5", className)}>
      <span className="flex items-center gap-2 text-body font-medium text-fg-primary">
        <span aria-hidden="true" className={cn("size-[7px] shrink-0 rounded-full", DOT[status])} />
        <span className="truncate">{label}</span>
      </span>
      {detail && <span className="truncate text-small text-fg-tertiary">{detail}</span>}
    </span>
  );
}

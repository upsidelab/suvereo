import type { ReactNode } from "react";
import { CircleAlertIcon } from "lucide-react";

export interface MessageNoticeProps {
  children: ReactNode;
  action?: ReactNode;
}

/** Says next to a message what went wrong with it. */
export function MessageNotice({ children, action }: MessageNoticeProps) {
  return (
    <div className="flex min-h-10 items-center gap-2.5 rounded-control bg-status-danger-surface py-1 pl-3 pr-2 text-small text-fg-primary">
      <CircleAlertIcon className="size-3.5 shrink-0 text-status-danger-text" />
      <p className="min-w-0 flex-1 break-words py-1">{children}</p>
      {action}
    </div>
  );
}

import { cn } from "@/lib/utils.ts";
import { ReactNode } from "react";

export interface PageHeadingProps {
  title: string;
  description?: string;
  className?: string;
  children?: ReactNode;
}

export function PageHeading({ title, description, className, children }: PageHeadingProps) {
  return (
    <div className={cn("mb-6 flex items-start justify-between gap-6 md:mb-10", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-page font-semibold text-fg-primary">{title}</h1>
        {description && <p className="text-body text-fg-tertiary">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 items-start gap-2">{children}</div>}
    </div>
  )
}

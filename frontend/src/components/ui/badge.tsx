import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-block h-5 max-w-full truncate rounded-badge px-2 align-middle text-caption leading-5 font-medium",
  {
    variants: {
      tone: {
        neutral: "bg-surface-hover text-fg-secondary ring-1 ring-inset ring-line-control",
        brand: "bg-brand-subtle text-brand-on-subtle",
        success: "bg-status-success-subtle text-status-success-text",
        info: "bg-status-info-subtle text-status-info-text",
        warning: "bg-status-warning-subtle text-status-warning-text",
        danger: "bg-status-danger-subtle text-status-danger-text",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

export { Badge, badgeVariants }

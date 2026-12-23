import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const alertVariants = cva(
  "relative w-full rounded-card border px-4 py-3 text-small text-fg-secondary [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-3.5 [&>svg]:size-4 [&>svg~*]:pl-7",
  {
    variants: {
      status: {
        neutral: "border-line-control bg-surface-panel [&>svg]:text-icon",
        info: "border-line-hairline bg-status-info-surface [&>svg]:text-status-info-text",
        success: "border-line-hairline bg-status-success-surface [&>svg]:text-status-success-text",
        warning: "border-line-hairline bg-status-warning-surface [&>svg]:text-status-warning-text",
        danger: "border-line-hairline bg-status-danger-surface [&>svg]:text-status-danger-text",
      },
    },
    defaultVariants: {
      status: "neutral",
    },
  }
)

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, status, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ status }), className)}
    {...props}
  />
))
Alert.displayName = "Alert"

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    className={cn("mb-0.5 text-body font-medium text-fg-primary", className)}
    {...props}
  />
))
AlertTitle.displayName = "AlertTitle"

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("text-small text-fg-secondary", className)}
    {...props}
  />
))
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertTitle, AlertDescription }

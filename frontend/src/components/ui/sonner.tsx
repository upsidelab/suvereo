import { CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { buttonVariants } from "@/components/ui/button"

const Toaster = (props: ToasterProps) => (
  <Sonner
    position="bottom-right"
    offset={24}
    icons={{
      success: <CircleCheckIcon className="size-4 text-status-success-text" />,
      info: <InfoIcon className="size-4 text-status-info-text" />,
      error: <TriangleAlertIcon className="size-4 text-status-danger-text" />,
    }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          "flex w-[var(--width)] items-start gap-3 rounded-card border border-line-control bg-surface-raised px-4 py-3 font-sans shadow-overlay max-[600px]:w-full",
        icon: "flex h-5 shrink-0 items-center",
        content: "flex min-w-0 flex-1 flex-col gap-0.5",
        title: "text-body font-medium text-fg-primary",
        description: "text-small text-fg-secondary",
        actionButton: buttonVariants({ variant: "outline", size: "sm" }),
      },
    }}
    {...props}
  />
)

export { Toaster }

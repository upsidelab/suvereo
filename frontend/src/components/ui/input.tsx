import * as React from "react"

import { cn } from "@/lib/utils"

/** For text that is there to read. A field that is only locked for a moment keeps its look. */
const readOnlyLook = "border-line-hairline bg-surface-tray"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-control w-full rounded-control border border-input bg-surface-panel px-3 py-1 text-base text-fg-primary md:text-body transition-colors duration-fast file:border-0 file:bg-transparent file:text-small file:font-medium file:text-foreground placeholder:text-fg-placeholder focus-visible:border-ring focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring aria-[invalid=true]:border-status-danger-dot aria-[invalid=true]:focus-visible:ring-status-danger-dot disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input, readOnlyLook }

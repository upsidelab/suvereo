import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { cn } from "@/lib/utils"
import { CheckIcon, MinusIcon } from "lucide-react"

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer h-4 w-4 shrink-0 rounded-xs border border-input bg-surface-panel focus-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-brand-solid data-[state=checked]:bg-brand-solid data-[state=checked]:text-brand-on-solid data-[state=indeterminate]:border-brand-solid data-[state=indeterminate]:bg-brand-solid data-[state=indeterminate]:text-brand-on-solid",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      className={cn("flex items-center justify-center text-current")}
    >
      {props.checked === "indeterminate"
        ? <MinusIcon className="size-3 [stroke-width:2.67]" />
        : <CheckIcon className="size-3 [stroke-width:2.67]" />}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-small font-medium transition-colors duration-fast focus-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-button hover:bg-action-primary-hover",
        destructive:
          "bg-destructive text-destructive-foreground shadow-button hover:bg-action-destructive-hover",
        outline:
          "border border-line-control bg-action-outline text-fg-primary shadow-lift hover:bg-action-outline-hover [&[aria-haspopup=menu][data-state=open]]:bg-action-outline-hover [:where(&)_svg]:text-icon",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-action-secondary-hover [:where(&)_svg]:text-icon",
        ghost: "text-fg-primary hover:bg-accent hover:text-accent-foreground [&[aria-haspopup=menu][data-state=open]]:bg-accent [:where(&)_svg]:text-icon",
        link: "text-fg-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-control px-3.5",
        sm: "h-control-sm gap-1.5 rounded-nav px-3 [&_svg]:size-3.5",
        lg: "h-10 px-6",
        icon: "size-control [:where(&:hover,&[data-state=open])_svg]:text-fg-secondary",
        "icon-sm": "size-8 rounded-nav [:where(&:hover,&[data-state=open])_svg]:text-fg-secondary",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }

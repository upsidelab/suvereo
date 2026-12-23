import { Button } from "@/components/ui/button.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import { ButtonProps } from "@/components/ui/button.tsx";
import { forwardRef, ReactNode } from "react";

export interface ButtonWithTooltipProps extends ButtonProps {
  tooltip: string;
  children: ReactNode;
}

export const ButtonWithTooltip = forwardRef<HTMLButtonElement, ButtonWithTooltipProps>(
  ({ tooltip, children, ...buttonProps }, ref) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button ref={ref} aria-label={tooltip} {...buttonProps}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  ),
);
ButtonWithTooltip.displayName = "ButtonWithTooltip";

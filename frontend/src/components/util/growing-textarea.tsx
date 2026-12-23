import { ComponentProps, forwardRef } from "react";
import { Textarea } from "@/components/ui/textarea.tsx";
import { cn } from "@/lib/utils.ts";

interface GrowingTextareaProps extends ComponentProps<"textarea"> {
  value: string;
}

// One line is as tall as an input.
const PADDING = "py-[5px] md:py-[7px]";

/** As tall as its text. A copy of the text sets the height, so the page doesn't jump while one types. */
export const GrowingTextarea = forwardRef<HTMLTextAreaElement, GrowingTextareaProps>(({ value, className, ...props }, ref) => (
  <div className="grid grid-cols-1 [&>*]:[grid-area:1/1]">
    <div
      aria-hidden="true"
      className={cn(
        "invisible whitespace-pre-wrap border px-3 text-base [overflow-wrap:break-word] md:text-body",
        PADDING,
        className,
      )}
    >
      {value}{" "}
    </div>
    <Textarea ref={ref} rows={1} value={value} className={cn("min-h-0 resize-none overflow-hidden", PADDING, className)} {...props} />
  </div>
));
GrowingTextarea.displayName = "GrowingTextarea";

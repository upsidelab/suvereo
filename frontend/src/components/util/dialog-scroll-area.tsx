import { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/** Takes the height a tall dialog has left, and fades out what is still below. */
export function DialogScrollArea({ className, children }: { className?: string; children: ReactNode }) {
  return (
    // The padding leaves room for focus rings, which scrolling would clip.
    <div className="-mx-6 -mt-1 min-h-0 scroll-pb-16 overflow-y-auto px-6 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className={cn("flex flex-col", className)}>{children}</div>
      <div className="pointer-events-none sticky bottom-0 h-6 bg-gradient-to-t from-surface-raised to-transparent" />
    </div>
  );
}

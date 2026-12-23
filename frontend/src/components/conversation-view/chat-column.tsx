import type { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/** Keeps the messages and the composer at the same width, one above the other. */
export function ChatColumn({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("mx-auto w-full max-w-[calc(var(--size-chat-column)+2rem)] px-4", className)}>{children}</div>
  );
}

import { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

export interface PageMainProps {
  className?: string;
  children: ReactNode;
}

export function PageMain({ children, className }: PageMainProps) {
  return (
    <div className={cn("mx-auto w-full max-w-[calc(var(--size-content)+64px)] px-8 py-10", className)}>
      {children}
    </div>
  )
}

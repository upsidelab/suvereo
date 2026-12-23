import { cn } from "@/lib/utils.ts";

/** One short bar per step. The words beside it say the same to screen readers. */
export function SegmentedProgress({ done, steps }: { done: number; steps: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: steps }, (_, index) => (
        <span key={index} className={cn("h-1 w-4 rounded-full", index < done ? "bg-brand-solid" : "bg-line-control")} />
      ))}
    </span>
  );
}

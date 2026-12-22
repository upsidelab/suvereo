import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-xs bg-surface-hover [animation-duration:var(--duration-loop-shimmer)]", className)}
      {...props}
    />
  )
}

export { Skeleton }

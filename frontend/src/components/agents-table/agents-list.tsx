import { forwardRef, ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { SkeletonLoader } from "@/components/util/skeleton-loader.tsx";
import { ListStatus } from "./hooks/use-agents.ts";

interface AgentsListProps {
  status: ListStatus;
  onRetry: () => void;
  children: ReactNode;
}

/** The list, or why there is none to show. */
export const AgentsList = forwardRef<HTMLDivElement, AgentsListProps>(({ status, onRetry, children }, ref) => (
  <div ref={ref} tabIndex={-1} aria-busy={status === "loading"} className="outline-none">
    {status === "denied" && (
      <EmptyState
        illustration="no-access"
        title="You can't see these agents"
        description="You no longer have access to them, or the workspace was deleted."
      />
    )}
    {status === "failed" && (
      <EmptyState title="This list didn't load" description="Something went wrong on the way. Try again in a moment.">
        <Button variant="outline" onClick={onRetry}>Try again</Button>
      </EmptyState>
    )}
    {(status === "loading" || status === "ready") && (
      <SkeletonLoader skeleton={<Skeleton className="h-[116px] w-full rounded-tray" />} isLoading={status === "loading"}>
        {children}
      </SkeletonLoader>
    )}
  </div>
));
AgentsList.displayName = "AgentsList";

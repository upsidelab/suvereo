import { ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { SkeletonLoader } from "@/components/util/skeleton-loader.tsx";
import { Integration } from "@/lib/types.ts";
import { IntegrationTab, isInTab } from "./hooks/use-integration-tab.ts";
import { ListStatus } from "./hooks/use-integrations.ts";
import { NoIntegrationsInTab } from "./no-integrations.tsx";

const TABS: { value: IntegrationTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "content", label: "Bring content in" },
  { value: "tools", label: "Give agents tools" },
];

interface IntegrationsListProps {
  status: ListStatus;
  integrations: Integration[];
  tab: IntegrationTab;
  onTabChange: (tab: IntegrationTab) => void;
  onRetry: () => void;
  emptyState: ReactNode;
  children: (integrations: Integration[]) => ReactNode;
}

/** The tabs, and whatever there is to show in the open one. */
export function IntegrationsList({ status, integrations, tab, onTabChange, onRetry, emptyState, children }: IntegrationsListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const shown = integrations.filter((integration) => isInTab(integration, tab));

  // The button that was used goes away, and would take the focus with it.
  const focusList = () => listRef.current?.focus({ preventScroll: true });

  if (status === "denied") {
    return (
      <EmptyState
        illustration="no-access"
        title="You can't see these integrations"
        description="You no longer have access to them, or the workspace was deleted."
      />
    );
  }

  const content = () => {
    if (status === "failed") {
      return (
        <EmptyState title="This list didn't load" description="Something went wrong on the way. Try again in a moment.">
          <Button
            variant="outline"
            onClick={() => {
              focusList();
              onRetry();
            }}
          >
            Try again
          </Button>
        </EmptyState>
      );
    }
    if (status === "ready" && integrations.length === 0) return emptyState;
    if (status === "ready" && shown.length === 0 && tab !== "all") {
      return (
        <NoIntegrationsInTab
          tab={tab}
          onShowAll={() => {
            focusList();
            onTabChange("all");
          }}
        />
      );
    }
    return (
      <SkeletonLoader skeleton={<Skeleton className="h-[100px] w-full" />} isLoading={status === "loading"}>
        {children(shown)}
      </SkeletonLoader>
    );
  };

  return (
    <Tabs activationMode="manual" value={tab} onValueChange={(next) => onTabChange(next as IntegrationTab)}>
      {(status === "loading" || integrations.length > 0) && (
        <TabsList className="mb-4 flex-wrap">
          {TABS.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              count={status === "ready" ? integrations.filter((integration) => isInTab(integration, value)).length : undefined}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      )}
      <TabsContent ref={listRef} value={tab} tabIndex={-1} aria-busy={status === "loading"}>{content()}</TabsContent>
    </Tabs>
  );
}

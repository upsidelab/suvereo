import { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { DOCS_URL } from "@/lib/links.ts";
import { IntegrationTab } from "./hooks/use-integration-tab.ts";

interface NoIntegrationsProps {
  canAdd: boolean;
  /** No installed plugin brings a type. */
  hasNoTypes: boolean;
  addButton: ReactNode;
}

const PURPOSE = "Integrations connect this workspace to other systems. Some bring content in for agents to search, others give agents tools.";

export function NoIntegrations({ canAdd, hasNoTypes, addButton }: NoIntegrationsProps) {
  if (hasNoTypes) {
    return (
      <EmptyState
        illustration="no-integrations"
        title="No integrations to add yet"
        description="Integrations come with plugins, and no installed plugin offers any."
      >
        <Button variant="outline" asChild>
          <a href={`${DOCS_URL}/customization/integrations`} target="_blank" rel="noreferrer">
            <BookOpen aria-hidden="true" />How to add a type
          </a>
        </Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState
      illustration="no-integrations"
      title="No integrations yet"
      description={canAdd ? PURPOSE : `${PURPOSE} Someone who manages this workspace can add one.`}
    >
      {canAdd && addButton}
    </EmptyState>
  );
}

const EMPTY_TAB_TITLES: Record<Exclude<IntegrationTab, "all">, string> = {
  content: "No integration brings content in",
  tools: "No integration gives agents tools",
};

export function NoIntegrationsInTab({ tab, onShowAll }: { tab: Exclude<IntegrationTab, "all">; onShowAll: () => void }) {
  return (
    <EmptyState illustration="empty-list" title={EMPTY_TAB_TITLES[tab]}>
      <Button variant="outline" onClick={onShowAll}>Show all integrations</Button>
    </EmptyState>
  );
}

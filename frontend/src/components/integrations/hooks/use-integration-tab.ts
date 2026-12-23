import { useSearchParams } from "react-router-dom";
import { useChangeFilters } from "@/hooks/use-change-filters.ts";
import { Integration } from "@/lib/types.ts";

const MATCHES = {
  all: () => true,
  content: ({ syncable }: Integration) => syncable,
  tools: ({ provides_tools }: Integration) => provides_tools,
};

export type IntegrationTab = keyof typeof MATCHES;

export const isInTab = (integration: Integration, tab: IntegrationTab) => MATCHES[tab](integration);

/** The open tab of the list, kept in the URL. */
export function useIntegrationTab() {
  const [searchParams] = useSearchParams();
  const change = useChangeFilters();
  const requested = searchParams.get("tab");
  const tab: IntegrationTab = requested === "content" || requested === "tools" ? requested : "all";

  return { tab, setTab: (next: IntegrationTab) => change({ tab: next === "all" ? undefined : next }) };
}

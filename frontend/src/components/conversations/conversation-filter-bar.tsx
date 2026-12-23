import { ConversationFilters } from "@/components/conversations/hooks/use-conversation-filters.ts";
import { useConversationAgents } from "@/components/conversations/hooks/use-conversation-agents.ts";
import { ORIGIN_LABELS } from "@/components/conversations/origins.ts";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu.tsx";
import { TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { FilterMenu } from "@/components/util/filter-menu.tsx";
import { SearchField } from "@/components/util/search-field.tsx";
import { ConversationListItem } from "@/lib/types.ts";

const ALL = "all";

interface ConversationFilterBarProps {
  filters: ConversationFilters;
  agents: ReturnType<typeof useConversationAgents>;
  canViewAll: boolean;
  searchText: string;
  onSearchTextChange: (text: string) => void;
}

export function ConversationFilterBar({
  filters,
  agents: { agents, hasFailed, retry },
  canViewAll,
  searchText,
  onSearchTextChange,
}: ConversationFilterBarProps) {
  const { agentId, origin, mine } = filters;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <SearchField
        type="search"
        label="Search conversations"
        value={searchText}
        onChange={(event) => onSearchTextChange(event.target.value)}
        className="w-full sm:w-64"
      />

      {canViewAll && (
        <TabsList>
          <TabsTrigger value="mine">Mine</TabsTrigger>
          <TabsTrigger value="everyone">Everyone</TabsTrigger>
        </TabsList>
      )}

      <FilterMenu
        label="Agent"
        value={agentId?.toString() ?? ALL}
        options={[
          { value: ALL, label: "All" },
          ...(agents ?? []).map(({ id, name, deleted_at }) => ({
            value: id.toString(),
            label: deleted_at ? `${name} (deleted)` : name,
          })),
        ]}
        fallback={agents || hasFailed ? `#${agentId}` : "…"}
        onValueChange={(value) => filters.setAgentId(value === ALL ? undefined : Number(value))}
      >
        {hasFailed && (
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              void retry();
            }}
          >
            The agents didn't load. Try again
          </DropdownMenuItem>
        )}
      </FilterMenu>

      {!mine && (
        <FilterMenu
          label="Origin"
          value={origin ?? ALL}
          options={[
            { value: ALL, label: "All" },
            ...Object.entries(ORIGIN_LABELS).map(([value, label]) => ({ value, label })),
          ]}
          onValueChange={(value) => filters.setOrigin(value === ALL ? undefined : value as ConversationListItem["origin"])}
        />
      )}
    </div>
  );
}

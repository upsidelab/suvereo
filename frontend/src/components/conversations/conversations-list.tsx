import { useCallback, useRef, useState } from "react";
import { ConversationFilterBar } from "@/components/conversations/conversation-filter-bar.tsx";
import { ConversationRow } from "@/components/conversations/conversation-row.tsx";
import { useConversationAgents } from "@/components/conversations/hooks/use-conversation-agents.ts";
import { useConversationFilters } from "@/components/conversations/hooks/use-conversation-filters.ts";
import { NoConversations, NoMatchingConversations } from "@/components/conversations/no-conversations.tsx";
import { Tabs, TabsContent } from "@/components/ui/tabs.tsx";
import { PaginatedTable } from "@/components/util/paginated-table.tsx";
import { useSearchText } from "@/hooks/use-search-text.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { plural } from "@/lib/text.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

const HIDDEN_WHEN_NARROW = "max-xl:hidden";
const MINE_COLUMNS = {
  headers: ["Conversation", "Agent", "Last activity"],
  classNames: ["w-full xl:w-[58%]", HIDDEN_WHEN_NARROW, `${HIDDEN_WHEN_NARROW} xl:w-[17%]`],
};
const EVERYONE_COLUMNS = {
  headers: ["Conversation", "Agent", "Started by", "Origin", "Last activity"],
  classNames: [
    "w-full xl:w-[37%]",
    `${HIDDEN_WHEN_NARROW} xl:w-[18%]`,
    HIDDEN_WHEN_NARROW,
    `${HIDDEN_WHEN_NARROW} xl:w-[8%]`,
    `${HIDDEN_WHEN_NARROW} xl:w-[12%]`,
  ],
};

interface ConversationsListProps {
  dataSetId: number;
}

export function ConversationsList({ dataSetId }: ConversationsListProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const canViewAll = hasDataSetPermission(PERMISSIONS.CONVERSATION.VIEW_ALL);
  const canConverse = hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE);
  const filters = useConversationFilters(canViewAll, canConverse);
  const { mine, agentId, origin, search, isFiltered } = filters;
  const [searchText, setSearchText] = useSearchText(search, filters.setSearch);
  const agents = useConversationAgents(dataSetId);
  const [count, setCount] = useState<number>();
  const [isEmpty, setIsEmpty] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const loadItems = useCallback(
    (page: number) => api.conversations().getConversations(dataSetId, page, { mine, agentId, origin, search }),
    [dataSetId, mine, agentId, origin, search],
  );

  const clearFilters = () => {
    listRef.current?.focus({ preventScroll: true });
    setSearchText("");
    filters.clear();
  };

  // Someone who sees everyone's may have none of their own.
  const hasNothingToFilter = isEmpty && (!canViewAll || agents.agents?.length === 0);
  const { headers, classNames } = mine ? MINE_COLUMNS : EVERYONE_COLUMNS;

  const filterBar = !hasNothingToFilter && (
    <ConversationFilterBar
      filters={filters}
      agents={agents}
      canViewAll={canViewAll}
      searchText={searchText}
      onSearchTextChange={setSearchText}
    />
  );
  const list = (
    <PaginatedTable
      loadItems={loadItems}
      onItemsShown={(items) => {
        setCount(items.count);
        setIsEmpty(!isFiltered && items.count === 0);
      }}
      emptyState={isFiltered ? (
        <NoMatchingConversations search={search} mine={mine} onClear={clearFilters} />
      ) : (
        <NoConversations dataSetId={dataSetId} mine={mine} canConverse={canConverse} />
      )}
      tableLabel="Conversations"
      itemName="conversation"
      tableHeaders={headers}
      tableHeaderClassNames={classNames}
      tableRow={(conversation) => (
        <ConversationRow
          key={conversation.id}
          conversation={conversation}
          path={`/data-sets/${dataSetId}/chat/${conversation.id}`}
          showsStarter={!mine}
        />
      )}
    />
  );

  return (
    <>
      <p role="status" className="sr-only">{count !== undefined && plural(count, "conversation")}</p>
      {canViewAll ? (
        <Tabs
          activationMode="manual"
          value={mine ? "mine" : "everyone"}
          onValueChange={(tab) => filters.setMine(tab === "mine")}
        >
          {filterBar}
          <TabsContent ref={listRef} value={mine ? "mine" : "everyone"} tabIndex={-1}>{list}</TabsContent>
        </Tabs>
      ) : (
        <>
          {filterBar}
          <div ref={listRef} tabIndex={-1} className="focus-ring">{list}</div>
        </>
      )}
    </>
  );
}

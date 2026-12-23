import { Link } from "react-router-dom";
import { SquarePen } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";

interface NoConversationsProps {
  dataSetId: number;
  mine: boolean;
  canConverse: boolean;
}

export function NoConversations({ dataSetId, mine, canConverse }: NoConversationsProps) {
  return (
    <EmptyState
      illustration="no-conversations"
      title="No conversations yet"
      description={mine && canConverse
        ? "When you chat with an agent, the conversation is kept here so you can pick it up later."
        : "The conversations people have with agents in this workspace are kept here."}
    >
      {canConverse && (
        <Button asChild>
          <Link to={`/data-sets/${dataSetId}/chat/new`}><SquarePen aria-hidden="true" />New chat</Link>
        </Button>
      )}
    </EmptyState>
  );
}

interface NoMatchingConversationsProps {
  search: string;
  mine: boolean;
  onClear: () => void;
}

export function NoMatchingConversations({ search, mine, onClear }: NoMatchingConversationsProps) {
  const searchedIn = mine ? "conversation titles" : "conversation titles and who started them";

  return (
    <EmptyState
      illustration="no-search-results"
      title={search ? `No conversations match “${search}”` : "No conversations match these filters"}
      description={search && `Search looks at ${searchedIn}. Try fewer words, or clear the search and filters.`}
    >
      <Button variant="outline" onClick={onClear}>Clear search and filters</Button>
    </EmptyState>
  );
}

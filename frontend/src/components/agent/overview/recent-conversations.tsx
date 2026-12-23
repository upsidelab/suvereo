import { useMemo } from "react";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { RowLink } from "@/components/util/row-link.tsx";
import { useAnswer } from "@/hooks/use-answer.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { starterName } from "@/lib/people.ts";
import { capitalized } from "@/lib/text.ts";
import { formatAgo } from "@/lib/time.ts";
import { NothingYet } from "./nothing-yet.tsx";
import { ViewAllLink } from "./view-all-link.tsx";

const api = new ApiClient(authenticationProviderInstance);

interface RecentConversationsProps {
  dataSetId: number;
  agentId: number;
  /** The person sees only their own. */
  isOwn: boolean;
  canStart: boolean;
}

export function RecentConversations({ dataSetId, agentId, isOwn, canStart }: RecentConversationsProps) {
  const ask = useMemo(() => () => api.conversations().getConversations(dataSetId, 1, { agentId }), [dataSetId, agentId]);
  const { value, isLoading, hasFailed, isRetrying, retry } = useAnswer(ask);
  const conversations = value?.results.slice(0, 3) ?? [];
  const title = isOwn ? "Your conversations" : "Recent conversations";

  return (
    <PageSection
      title={title}
      action={conversations.length > 0 && (
        <ViewAllLink to={`/data-sets/${dataSetId}/conversations?agent_id=${agentId}${isOwn ? "" : "&mine=false"}`} what="conversations" />
      )}
    >
      {isLoading && <Skeleton role="status" aria-label="Loading the conversations" className="h-60 rounded-tray" />}
      {hasFailed && <LoadFailed message="These conversations didn't load." onRetry={retry} isRetrying={isRetrying} />}
      {value && conversations.length === 0 && <NothingYet>None yet.{canStart && " Open Chat to try it."}</NothingYet>}
      {conversations.length > 0 && (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead>Conversation</TableHead>
              <TableHead className="text-right">When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {conversations.map((conversation) => {
              const name = conversation.summary || "Untitled conversation";
              return (
                <TableRow key={conversation.id} className="relative">
                  <TableCell className="w-full max-w-0">
                    <div className="flex flex-col gap-0.5">
                      <RowLink to={`/data-sets/${dataSetId}/chat/${conversation.id}`} title={name}>{name}</RowLink>
                      {!isOwn && <span className="truncate text-fg-tertiary">{starterName(conversation)}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right text-fg-tertiary">
                    {capitalized(formatAgo(conversation.last_activity_at))}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageSection>
  );
}

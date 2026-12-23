import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import type { ConversationListItem } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";
import { firstQuestionOf } from "../open-chats.ts";
import { groupByDay } from "./group-by-day.ts";
import type { RecentChats } from "./use-recent-chats.ts";

const nameOf = ({ id, summary }: ConversationListItem): string | undefined => summary || firstQuestionOf(id);

function ChatLink({ chat, dataSetId, isOpen }: { chat: ConversationListItem; dataSetId: number; isOpen: boolean }) {
  const title = nameOf(chat) || "Untitled conversation";

  return (
    <Link
      to={`/data-sets/${dataSetId}/chat/${chat.id}`}
      title={title}
      aria-current={isOpen ? "page" : undefined}
      className={cn(
        "block truncate rounded-nav px-3 py-[7px] text-small text-fg-secondary outline-none transition-colors duration-fast hover:bg-surface-hover hover:text-fg-primary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-md:py-2.5",
        isOpen && "bg-surface-selected-subtle font-medium text-fg-primary hover:bg-surface-selected-subtle",
      )}
    >
      {title}
    </Link>
  );
}

/** Asks for more when it scrolls into view, and again after each page while it still is. */
function MoreChats({ onReach, loadedCount }: { onReach: () => void; loadedCount: number }) {
  const markerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onReach());
    observer.observe(markerRef.current!);
    return () => observer.disconnect();
  }, [onReach, loadedCount]);

  return (
    <div ref={markerRef} role="status" className="flex justify-center py-3">
      <Spinner className="size-4 text-icon" />
      <span className="sr-only">Loading more chats</span>
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <div className="space-y-2 px-3 pt-3.5 text-small text-fg-tertiary">{children}</div>
);

export interface RecentListProps extends RecentChats {
  dataSetId: number;
  openChatId: number | null;
}

export function RecentList({ chats, hasMore, hasFailed, loadMore, dataSetId, openChatId }: RecentListProps) {
  // A file attached to a new chat starts a conversation, and the message may never follow.
  const startedChats = chats?.filter((chat) => nameOf(chat) || chat.id === openChatId);
  if (startedChats?.length === 0 && !hasMore) return <Note>Your chats will show up here.</Note>;

  return (
    <>
      {groupByDay(startedChats ?? []).map((group) => (
        <section key={group.label} aria-label={group.label} className="pt-3.5">
          <h2 className="flex h-6 items-center px-2.5 text-caption font-medium text-fg-tertiary">{group.label}</h2>
          <ul>
            {group.chats.map((chat) => (
              <li key={chat.id}>
                <ChatLink chat={chat} dataSetId={dataSetId} isOpen={chat.id === openChatId} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {hasFailed && (
        <Note>
          <p role="alert">{chats ? "The older chats didn't load." : "Your chats didn't load."}</p>
          <Button variant="outline" size="sm" onClick={loadMore}>Try again</Button>
        </Note>
      )}
      {!hasFailed && chats && hasMore && <MoreChats onReach={loadMore} loadedCount={chats.length} />}
      {!hasFailed && !chats && (
        <div role="status" aria-label="Loading your chats" className="space-y-4 px-3 pt-6">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}
    </>
  );
}

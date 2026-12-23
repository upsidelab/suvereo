import { useLocation } from "react-router-dom";
import { ORIGIN_LABELS } from "@/components/conversations/origins.ts";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { RowLink } from "@/components/util/row-link.tsx";
import { starterName } from "@/lib/people.ts";
import { capitalized } from "@/lib/text.ts";
import { formatAgo, formatDayAndTime } from "@/lib/time.ts";
import { ConversationListItem } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";

function agentProblem({ agent }: ConversationListItem): string | null {
  if (agent.deleted_at) return "agent deleted";
  return agent.corrupted ? "agent not working" : null;
}

/** Null when the name is already the email. */
function starterDetail(conversation: ConversationListItem): string | null {
  if (conversation.origin === "api") return "Service account";
  return starterName(conversation) === conversation.user_email ? null : conversation.user_email;
}

interface ConversationRowProps {
  conversation: ConversationListItem;
  path: string;
  showsStarter: boolean;
}

export function ConversationRow({ conversation, path, showsStarter }: ConversationRowProps) {
  const { search } = useLocation();
  const title = conversation.summary || "Untitled conversation";
  const problem = agentProblem(conversation);
  const color = problem ? "text-fg-tertiary" : "text-fg-primary";
  const details = [`Started ${formatDayAndTime(conversation.started_at)}`, problem].filter(Boolean).join(" · ");
  const lastActivity = formatAgo(conversation.last_activity_at);
  const origin = ORIGIN_LABELS[conversation.origin];
  const starter = starterName(conversation);
  const starterLine = starterDetail(conversation);

  return (
    <TableRow className="relative">
      <TableCell className="max-w-0">
        <div className="flex flex-col gap-0.5">
          {/* The chat links back to the list as it was. */}
          <RowLink to={path} state={{ conversationsSearch: search }} title={title} className={color}>
            {title}
          </RowLink>
          <span className="text-fg-tertiary xl:truncate">{details}</span>
        </div>
        <div className="mt-3 flex flex-col gap-1 xl:hidden">
          <span className={cn("truncate", color)}>{conversation.agent.name}</span>
          {showsStarter && (
            <>
              <span className="text-fg-tertiary">By {starter} · {origin}</span>
              {starterLine && <span className="truncate text-fg-tertiary">{starterLine}</span>}
            </>
          )}
          <span className="text-fg-tertiary">Last activity {lastActivity}</span>
        </div>
      </TableCell>
      <TableCell className="max-w-0 max-xl:hidden">
        <span className={cn("block truncate", color)}>{conversation.agent.name}</span>
      </TableCell>
      {showsStarter && (
        <>
          <TableCell className="max-w-0 max-xl:hidden">
            <div className="flex flex-col gap-0.5">
              <span className="truncate text-body font-medium">{starter}</span>
              {starterLine && <span className="truncate text-fg-tertiary">{starterLine}</span>}
            </div>
          </TableCell>
          <TableCell className="max-xl:hidden">{origin}</TableCell>
        </>
      )}
      <TableCell className="whitespace-nowrap text-fg-tertiary max-xl:hidden">{capitalized(lastActivity)}</TableCell>
    </TableRow>
  );
}

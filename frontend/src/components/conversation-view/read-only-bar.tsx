import { LockIcon, SquarePenIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { starterName } from "@/lib/people.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import type { Conversation } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { ChatColumn } from "./chat-column.tsx";
import type { ReadOnlyReason } from "./read-only.ts";

function describeReason(reason: ReadOnlyReason, conversation: Conversation): string {
  switch (reason) {
    case "run":
      return "This is the record of an agentic execution.";
    case "someone-else":
      return `Read-only: this is ${starterName(conversation)}'s conversation.`;
    case "agent-deleted":
      return `Read-only: the ${conversation.agent.name} was deleted.`;
    case "agent-broken":
      return `Read-only: the ${conversation.agent.name} needs fixing by an admin.`;
    case "no-permission":
      return "You can read conversations here but not send messages.";
  }
}

export interface ReadOnlyBarProps {
  reason: ReadOnlyReason;
  conversation: Conversation;
}

/** Stands where the composer would, and says why it isn't there. */
export function ReadOnlyBar({ reason, conversation }: ReadOnlyBarProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const { data_set_id: dataSetId, agentic_execution_id: runId } = conversation;

  return (
    <ChatColumn className="shrink-0 pb-4">
      <div className="flex min-h-14 items-center gap-2.5 rounded-composer border border-line-hairline bg-surface-tray py-3 pl-4 pr-3 shadow-raised">
        <LockIcon className="size-4 shrink-0 text-icon" />
        <p className="min-w-0 flex-1 break-words text-body text-fg-secondary">{describeReason(reason, conversation)}</p>
        {reason === "run" && runId !== null && (
          <Button asChild variant="outline" size="sm">
            <Link to={`/data-sets/${dataSetId}/agentic-executions/${runId}`}>View run</Link>
          </Button>
        )}
        {reason !== "run" && hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE) && (
          <Button asChild variant="outline" size="sm">
            <Link to={`/data-sets/${dataSetId}/chat/new`}><SquarePenIcon />New chat</Link>
          </Button>
        )}
      </div>
    </ChatColumn>
  );
}

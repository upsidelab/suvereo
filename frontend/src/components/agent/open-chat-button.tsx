import { MessageCircleIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import { newChatPath } from "./agent-paths.ts";

interface OpenChatButtonProps {
  dataSetId: number;
  agentId: number;
  /** Why this agent can't be talked to. */
  obstacle: string | null;
}

export function OpenChatButton({ dataSetId, agentId, obstacle }: OpenChatButtonProps) {
  if (!obstacle) {
    return (
      <Button variant="outline" asChild>
        <Link to={newChatPath(dataSetId, agentId)}><MessageCircleIcon aria-hidden="true" />Open Chat</Link>
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Not `disabled`, which would keep the reason from the keyboard. */}
        <Button type="button" variant="outline" aria-disabled="true" className="cursor-not-allowed opacity-50 hover:bg-action-outline">
          <MessageCircleIcon aria-hidden="true" />Open Chat
        </Button>
      </TooltipTrigger>
      <TooltipContent>{obstacle}</TooltipContent>
    </Tooltip>
  );
}

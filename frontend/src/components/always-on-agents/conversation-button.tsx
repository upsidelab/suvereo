import { MouseEvent } from "react";
import { MessageSquare, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip.tsx";

type ConversationButtonProps = {
  acceptsUserMessages: boolean;
  canConverse: boolean;
  onOpen: (event: MouseEvent) => void;
  showLabel?: boolean;
};

export function ConversationButton({ acceptsUserMessages, canConverse, onOpen, showLabel = false }: ConversationButtonProps) {
  const Icon = canConverse ? MessageSquarePlus : MessageSquare;
  const label = canConverse ? "Chat with the agent" : "View conversation";
  const size = showLabel ? "default" : "sm";

  if (!acceptsUserMessages) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} onClick={event => event.stopPropagation()}>
            <Button variant="outline" size={size} disabled>
              <MessageSquare className="h-4 w-4" />{showLabel && "View conversation"}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p>This always-on agent does not support interactive chat</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" size={size} onClick={onOpen}>
          <Icon className="h-4 w-4" />{showLabel && label}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

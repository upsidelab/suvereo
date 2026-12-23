import type { ReactNode } from "react";
import { DropZone } from "./drop-zone.tsx";
import { useAttachments } from "./hooks/use-attachments.ts";
import { MessageComposer, type MessageComposerProps } from "./message-composer.tsx";

export interface ChatWindowProps extends Omit<MessageComposerProps, "attachments"> {
  children: ReactNode;
  conversationId?: number;
  agentId?: number;
  canAttachFiles: boolean;
}

/** A chat one can write in: the messages with the composer under them. */
export function ChatWindow({ children, conversationId, agentId, canAttachFiles, ...composer }: ChatWindowProps) {
  const attachments = useAttachments({ conversationId, agentId, isEnabled: canAttachFiles });

  return (
    <div {...attachments.getRootProps()} className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        {children}
        {attachments.isDragging && <DropZone types={attachments.types} />}
      </div>
      <MessageComposer attachments={attachments} {...composer} />
    </div>
  );
}

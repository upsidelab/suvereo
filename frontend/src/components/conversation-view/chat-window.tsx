import React from "react";
import { MessageComposer } from "@/components/conversation-view/message-composer.tsx";
import { cn } from "@/lib/utils";

import type { MessageComposerProps } from "@/components/conversation-view/message-composer.tsx";

interface ChatWindowProps extends MessageComposerProps {
  children: React.ReactNode;
  className?: string;
}

export function ChatWindow({ children, className, ...composer }: ChatWindowProps) {
  return (
    <div className={cn("flex grow flex-col px-4", className)}>
      {children}
      <div className="bottom-0 sticky flex-shrink-0 bg-background pb-4">
        <MessageComposer {...composer} />
      </div>
    </div>
  );
}

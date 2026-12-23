import { ChevronLeftIcon, MessagesSquareIcon, SquarePenIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { OpenSidebarButton } from "@/components/navigation/open-sidebar-button.tsx";
import { Button } from "@/components/ui/button.tsx";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";
import { useSidebar } from "@/components/ui/sidebar.tsx";
import { useChatLayout } from "./chat-layout-context.ts";

export interface ChatHeaderProps {
  title: string;
  /** The list of conversations, as the person left it. */
  conversationsPath?: string;
  isNewChat?: boolean;
}

/** Takes the place of the top bar: Recent, once it is hidden, and the name of the conversation. */
export function ChatHeader({ title, conversationsPath, isNewChat = false }: ChatHeaderProps) {
  const { newChatPath, recent } = useChatLayout();
  const { isMobile } = useSidebar();
  const isRecentHidden = !recent?.isBeside;

  return (
    <header className="flex h-topbar shrink-0 items-center gap-2 pl-4 pr-3 md:pl-6">
      <OpenSidebarButton />
      {conversationsPath && (
        <Button asChild variant="ghost" size="sm" className="shrink-0 max-md:size-8 max-md:p-0">
          <Link to={conversationsPath} aria-label="Conversations">
            <ChevronLeftIcon />
            <span className="max-md:hidden">Conversations</span>
          </Link>
        </Button>
      )}
      {recent && isRecentHidden && (
        <Button
          ref={recent.toggleRef}
          variant="ghost"
          size="sm"
          aria-expanded={recent.isSheetOpen}
          onClick={recent.show}
          className="shrink-0"
        >
          <MessagesSquareIcon />
          {isMobile ? "History" : "Recent"}
        </Button>
      )}
      {newChatPath && isRecentHidden && !isNewChat && (
        <ButtonWithTooltip asChild variant="ghost" size="icon-sm" tooltip="New chat" className="shrink-0">
          <Link to={newChatPath}><SquarePenIcon /></Link>
        </ButtonWithTooltip>
      )}
      {title && <h1 className="min-w-0 truncate text-body font-medium text-fg-primary" title={title}>{title}</h1>}
    </header>
  );
}

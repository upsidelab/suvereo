import type { ReactNode } from "react";
import { useOwnHeader } from "@/lib/breadcrumbs.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { ChatLayoutContext } from "./chat-layout-context.ts";
import { RecentPanel } from "./recent/recent-panel.tsx";
import { useRecentChats } from "./recent/use-recent-chats.ts";
import { type RecentPanelState, useRecentPanel } from "./recent/use-recent-panel.ts";

interface RecentProps {
  panel: RecentPanelState;
  dataSetId: number;
  openChatId: number | null;
}

function Recent({ dataSetId, ...props }: RecentProps) {
  const recentChats = useRecentChats(dataSetId);
  return <RecentPanel dataSetId={dataSetId} {...recentChats} {...props} />;
}

export interface ChatLayoutProps {
  dataSetId: number;
  openChatId: number | null;
  children: ReactNode;
}

/** The recent chats and, beside them, one chat with a header of its own. Both scroll separately. */
export function ChatLayout({ dataSetId, openChatId, children }: ChatLayoutProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const panel = useRecentPanel();
  const canConverse = hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE);
  useOwnHeader();

  return (
    <ChatLayoutContext.Provider
      value={{
        newChatPath: canConverse ? `/data-sets/${dataSetId}/chat/new` : null,
        recent: canConverse ? panel : null,
      }}
    >
      <div className="relative grow">
        <div className="absolute inset-0 flex">
          {canConverse && <Recent panel={panel} dataSetId={dataSetId} openChatId={openChatId} />}
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </div>
    </ChatLayoutContext.Provider>
  );
}

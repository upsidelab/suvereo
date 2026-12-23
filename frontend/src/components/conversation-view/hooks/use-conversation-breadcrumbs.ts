import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

/**
 * Puts a conversation under a page this person can open.
 *
 * @param home Where it belongs: a run's under the runs, someone else's in the list, one's own in Chat.
 */
export function useConversationBreadcrumbs(title: string, home: "run" | "list" | "chat"): void {
  const { dataSetId, hasDataSetPermission, canOpen } = useApplicationContext()!;

  const section = () => {
    if (canOpen("agentic-executions") && (home === "run" || !canOpen("conversations"))) {
      return { label: "Agentic executions", to: `/data-sets/${dataSetId}/agentic-executions` };
    }
    return hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE) && home !== "list"
      ? { label: "Chat", to: `/data-sets/${dataSetId}/chat/new` }
      : { label: "Conversations", to: `/data-sets/${dataSetId}/conversations` };
  };

  useBreadcrumbs("workspace", section(), ...(title ? [{ label: title, hiddenFromTab: true }] : []));
}

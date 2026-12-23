import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { DATA_SET_PAGES } from "@/lib/permissions/pages.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

/** Leads back to a list this person can open: the runs, the chats, or a new chat. */
export function useConversationBreadcrumbs(title: string, isRun: boolean): void {
  const { dataSetId, hasDataSetPermission } = useApplicationContext()!;
  const canOpen = (page: keyof typeof DATA_SET_PAGES) => DATA_SET_PAGES[page].some((code) => hasDataSetPermission(code));

  const section = () => {
    if (canOpen("agentic-executions") && (isRun || !canOpen("history"))) {
      return { label: "Agentic executions", to: `/data-sets/${dataSetId}/agentic-executions` };
    }
    return hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE)
      ? { label: "Chat", to: `/data-sets/${dataSetId}/chat/new` }
      : { label: "Conversations", to: `/data-sets/${dataSetId}/history` };
  };

  useBreadcrumbs("workspace", section(), ...(title ? [{ label: title, hiddenFromTab: true }] : []));
}

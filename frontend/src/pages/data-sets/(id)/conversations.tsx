import { useParams } from "react-router-dom";
import { ConversationsList } from "@/components/conversations/conversations-list.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export function ConversationsPage() {
  const dataSetId = Number(useParams().id);
  const { hasDataSetPermission } = useApplicationContext()!;
  useBreadcrumbs("workspace", { label: "Conversations" });

  return (
    <PageMain>
      <PageHeading
        title="Conversations"
        description={hasDataSetPermission(PERMISSIONS.CONVERSATION.VIEW_ALL)
          ? "Conversations people have with agents in this workspace."
          : "Your conversations with agents in this workspace."}
      />
      <ConversationsList key={dataSetId} dataSetId={dataSetId} />
    </PageMain>
  );
}

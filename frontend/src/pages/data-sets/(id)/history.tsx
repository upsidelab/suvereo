import { ConversationsList } from "@/components/conversations/conversations-list.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function ChatHistory() {
  useBreadcrumbs("workspace", { label: "Conversations" });

  return (
    <PageMain>
      <PageHeading title="History" description="View your past conversations." />
      <ConversationsList />
    </PageMain>
  );
}

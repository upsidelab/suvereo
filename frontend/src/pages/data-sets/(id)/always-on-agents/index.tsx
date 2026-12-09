import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { InstancesList } from "@/components/always-on-agents/instances-list.tsx";

export function AlwaysOnAgentsPage() {
  return (
    <PageMain>
      <PageHeading
        title="Always-On Agents"
        description="Long-lived agents woken by events. Monitor running instances and the events they process."
      />
      <InstancesList />
    </PageMain>
  );
}

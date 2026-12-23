import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import AgentsTable from "@/components/agents-table";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export default function AgentsPage() {
  useBreadcrumbs("workspace", { label: "Agents" });

  return (
    <PageMain>
      <PageHeading title="Agents" description="They answer people in Chat and run agentic executions for other systems." />
      <AgentsTable />
    </PageMain>
  );
}

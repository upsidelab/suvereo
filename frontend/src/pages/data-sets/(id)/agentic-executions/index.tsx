import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { ExecutionsList } from "@/components/agentic-executions/executions-list.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function AgenticExecutionsPage() {
  useBreadcrumbs("workspace", { label: "Agentic executions" });

  return (
    <PageMain>
      <PageHeading
        title="Agentic Executions"
        description="Track autonomous agentic execution jobs and inspect their results."
      />
      <ExecutionsList />
    </PageMain>
  );
}

import { useParams } from "react-router-dom";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { ExecutionsList } from "@/components/agentic-executions/executions-list.tsx";
import { NewRunButton } from "@/components/agentic-executions/new-run-button.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function AgenticExecutionsPage() {
  const dataSetId = Number(useParams().id);
  useBreadcrumbs("workspace", { label: "Agentic executions" });

  return (
    <PageMain>
      <PageHeading
        title="Agentic executions"
        description="Runs that agents do in the background, started by other systems through the API or from here."
      >
        <NewRunButton />
      </PageHeading>
      <ExecutionsList key={dataSetId} dataSetId={dataSetId} />
    </PageMain>
  );
}

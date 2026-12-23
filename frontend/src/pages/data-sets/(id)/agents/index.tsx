import { useParams } from "react-router-dom";
import { AgentManager } from "@/components/agents-table/agent-manager.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export default function AgentsPage() {
  const dataSetId = Number(useParams().dataSetId);
  useBreadcrumbs("workspace", { label: "Agents" });

  return (
    <PageMain>
      <AgentManager key={dataSetId} dataSetId={dataSetId} />
    </PageMain>
  );
}

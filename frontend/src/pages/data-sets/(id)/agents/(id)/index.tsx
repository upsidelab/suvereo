import { useMatch, useParams } from "react-router-dom";
import { AgentPage } from "@/components/agent/agent-page.tsx";
import { NotFoundPage } from "@/pages/not-found.tsx";

export function AgentDetailPage() {
  const params = useParams();
  const isSettings = useMatch("/data-sets/:id/agents/:agentId/settings") !== null;
  const dataSetId = Number(params.id);
  const agentId = Number(params.agentId);
  if (!Number.isSafeInteger(agentId) || agentId < 1) {
    return <NotFoundPage />;
  }
  return <AgentPage key={`${dataSetId}/${agentId}`} dataSetId={dataSetId} agentId={agentId} tab={isSettings ? "settings" : "overview"} />;
}

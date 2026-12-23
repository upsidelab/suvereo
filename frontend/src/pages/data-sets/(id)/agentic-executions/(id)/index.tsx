import { useParams } from "react-router-dom";
import { ExecutionPage } from "@/components/agentic-executions/execution-page.tsx";
import { NotFoundPage } from "@/pages/not-found.tsx";

export function AgenticExecutionDetailPage() {
  const params = useParams();
  const dataSetId = Number(params.id);
  const executionId = Number(params.executionId);
  if (!Number.isSafeInteger(executionId) || executionId < 1) {
    return <NotFoundPage />;
  }
  return <ExecutionPage key={`${dataSetId}/${executionId}`} dataSetId={dataSetId} executionId={executionId} />;
}

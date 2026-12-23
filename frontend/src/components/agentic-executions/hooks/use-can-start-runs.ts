import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

/** Starting a run here begins with picking an agent, so it takes the permission to see them too. */
export function useCanStartRuns(): boolean {
  const { hasDataSetPermission } = useApplicationContext()!;
  return hasDataSetPermission(PERMISSIONS.AGENTIC_EXECUTION.CREATE) && hasDataSetPermission(PERMISSIONS.AGENT.VIEW);
}

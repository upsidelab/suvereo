import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export interface AgentPermissions {
  canChange: boolean;
  canDelete: boolean;
  canConverse: boolean;
}

export function useAgentPermissions(dataSetId: number): AgentPermissions {
  const { hasDataSetPermission } = useApplicationContext()!;
  return {
    canChange: hasDataSetPermission(PERMISSIONS.AGENT.CHANGE, dataSetId),
    canDelete: hasDataSetPermission(PERMISSIONS.AGENT.DELETE, dataSetId),
    canConverse: hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE, dataSetId),
  };
}

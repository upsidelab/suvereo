import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export interface IntegrationPermissions {
  canAdd: boolean;
  canChange: boolean;
  canDelete: boolean;
  canSync: boolean;
}

export function useIntegrationPermissions(dataSetId: number): IntegrationPermissions {
  const { hasDataSetPermission } = useApplicationContext()!;
  return {
    canAdd: hasDataSetPermission(PERMISSIONS.INTEGRATION.ADD, dataSetId),
    canChange: hasDataSetPermission(PERMISSIONS.INTEGRATION.CHANGE, dataSetId),
    canDelete: hasDataSetPermission(PERMISSIONS.INTEGRATION.DELETE, dataSetId),
    canSync: hasDataSetPermission(PERMISSIONS.INTEGRATION.SYNC, dataSetId),
  };
}

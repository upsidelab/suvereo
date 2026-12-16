import { useApplicationContext } from "@/lib/use-application-context.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { AlwaysOnInstance } from "@/lib/types.ts";

export function useCanManageInstance() {
  const { hasDataSetPermission } = useApplicationContext()!;
  return (instance: AlwaysOnInstance) =>
    (instance.isOwner && hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE))
    || hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL);
}

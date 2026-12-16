import { useCallback } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AssignmentOption, subjectOption } from "@/components/roles/assignment/assignment-option.ts";
import { AssignmentPanel } from "@/components/roles/assignment/assignment-panel.tsx";
import { useAssignments } from "@/components/roles/assignment/use-assignments.ts";
import { withoutGranted } from "@/components/roles/assignment/use-subject-candidates.ts";
import { OWNER_PICKER_NOTICE, useOwnerCandidates } from "@/components/always-on-agents/hooks/use-owner-candidates.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface InstanceOwnersPanelProps {
  instanceId: number;
  canManage: boolean;
  onChanged?: () => void;
}

export function InstanceOwnersPanel({ instanceId, canManage, onChanged }: InstanceOwnersPanelProps) {
  const { load: loadAccounts, limitation } = useOwnerCandidates();

  const loadItems = useCallback(async () => {
    const owners = await api.alwaysOnAgents().listOwners(instanceId);
    return owners.map((owner) => subjectOption({ id: owner.userId, ...owner }));
  }, [instanceId]);

  const loadCandidates = useCallback(
    async (granted: AssignmentOption[]) => withoutGranted(await loadAccounts(), granted),
    [loadAccounts]
  );

  const { items, candidates, error, pickerNotice, submit } = useAssignments({
    canAssign: canManage,
    loadItems,
    loadCandidates,
    itemsError: "Could not load the owners of this instance.",
    candidatesNotice: OWNER_PICKER_NOTICE,
    onChanged,
  });

  return (
    <AssignmentPanel
      items={items}
      candidates={candidates}
      canAssign={canManage}
      columnLabel="Owner"
      emptyMessage="This instance has no owners."
      pickerPlaceholder="Select an owner..."
      pickerEmptyPlaceholder="Nobody left to add as an owner"
      error={error}
      pickerNotice={pickerNotice}
      onAdd={(option) => submit(api.alwaysOnAgents().addOwner(instanceId, option.id), "Could not add this owner.")}
      onRemove={(option) => submit(
        api.alwaysOnAgents().removeOwner(instanceId, option.id),
        "Could not remove this owner."
      )}
    >
      {canManage && limitation && <p className="text-sm text-muted-foreground mb-4">{limitation}</p>}
    </AssignmentPanel>
  );
}

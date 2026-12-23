import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loadDefinitions } from "@/components/agentic-executions/run-types.ts";
import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";
import { ApiClient } from "@/lib/api.ts";
import { isNotFound } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

/** False only when it is certain. People who can't start runs can't ask. */
function useMayBeStartedByOthers(agentId: number, isAsked: boolean): boolean {
  const { hasDataSetPermission } = useApplicationContext()!;
  const canAsk = hasDataSetPermission(PERMISSIONS.AGENTIC_EXECUTION.CREATE);
  const [hasNoDefinitions, setHasNoDefinitions] = useState(false);

  useEffect(() => {
    if (!isAsked || !canAsk) return;
    let isCurrent = true;
    loadDefinitions(agentId).then(
      (definitions) => isCurrent && setHasNoDefinitions(definitions.length === 0),
      (error) => console.error("Failed to load the execution definitions:", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [agentId, isAsked, canAsk]);

  return !hasNoDefinitions;
}

interface DeleteAgentDialogProps {
  agent: { id: number; name: string };
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDeleted: () => void;
}

export function DeleteAgentDialog({ agent: { id, name }, isOpen, onOpenChange, onDeleted }: DeleteAgentDialogProps) {
  const mayBeStartedByOthers = useMayBeStartedByOthers(id, isOpen);

  const confirm = async () => {
    try {
      await api.agents().deleteAgent(id);
      toast.success(`${name} deleted`);
    } catch (error) {
      if (!isNotFound(error)) throw error;
      toast.success(`${name} was already deleted`);
    }
    onDeleted();
  };

  return (
    <ConfirmDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      title={`Delete ${name}?`}
      description={(
        <>
          <p>It stops working and can't be brought back. Its conversations and run history stay.</p>
          {mayBeStartedByOthers && <p>If other systems start it, their next calls get an error.</p>}
        </>
      )}
      confirmLabel="Delete agent"
      errorFallback="The agent couldn't be deleted. Try again."
      onConfirm={confirm}
    />
  );
}

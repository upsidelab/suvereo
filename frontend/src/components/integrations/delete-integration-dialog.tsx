import { toast } from "sonner";
import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";
import { ApiClient } from "@/lib/api.ts";
import { isNotFound } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Integration } from "@/lib/types.ts";
import { isPluginMissing } from "./integrations.ts";

const api = new ApiClient(authenticationProviderInstance);

function consequencesOf(integration: Integration): string {
  const { syncable, provides_tools } = integration;
  const records = "the records it imported, so agents can no longer search them";
  if (isPluginMissing(integration)) return "The integration is removed, and with it any records it imported.";
  if (syncable && provides_tools) return `The integration is removed and so are ${records}. Agents also lose the tools it gives them.`;
  if (syncable) return `The integration is removed and so are ${records}.`;
  if (provides_tools) return "The integration is removed and agents lose the tools it gives them.";
  return "The integration is removed.";
}

interface DeleteIntegrationDialogProps {
  integration: Integration;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDeleted: () => void;
}

export function DeleteIntegrationDialog({ integration, isOpen, onOpenChange, onDeleted }: DeleteIntegrationDialogProps) {
  const { id, dataset, name } = integration;

  const confirm = async () => {
    try {
      await api.integrations().delete(dataset, id);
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
      description={<p>{consequencesOf(integration)} This can't be undone.</p>}
      confirmLabel="Delete integration"
      errorFallback="The integration couldn't be deleted. Try again."
      onConfirm={confirm}
    />
  );
}

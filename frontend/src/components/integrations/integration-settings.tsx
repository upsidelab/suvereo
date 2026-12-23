import { useId } from "react";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Input, readOnlyLook } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { ApiClient } from "@/lib/api.ts";
import { isNotFound } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Integration } from "@/lib/types.ts";
import { Config } from "./config-form/config-fields.ts";
import { IntegrationTypes } from "./hooks/use-integration-types.ts";
import { IntegrationForm } from "./integration-form.tsx";

const api = new ApiClient(authenticationProviderInstance);

function whenChangesApply({ syncable, provides_tools }: Integration): string {
  if (!syncable && !provides_tools) return "";
  const moments = [syncable && "to the next sync", provides_tools && "from an agent's next answer"].filter(Boolean);
  return `Changes apply ${moments.join(" and ")}.`;
}

interface IntegrationSettingsProps {
  dataSetId: number;
  integration: Integration;
  integrationTypes: IntegrationTypes;
  canSync: boolean;
  onSaved: (integration: Integration, shouldSync: boolean) => void;
  /** It was deleted in the meantime. */
  onGone: () => void;
  onTokenRenewed: (settings: Config) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
}

/** What the dialog for the settings of an integration holds. */
export function IntegrationSettings({
  dataSetId, integration, integrationTypes: { types, isLoading, hasFailed, retry }, canSync, onSaved, onGone, onTokenRenewed, onCancel, onPendingChange,
}: IntegrationSettingsProps) {
  const id = useId();
  const type = types.find((candidate) => candidate.type === integration.type);
  const typeName = type?.name ?? integration.integration_type_name ?? integration.type;

  const loadStored = async () =>
    (await api.integrations().list(dataSetId)).find(({ id }) => id === integration.id)?.config ?? integration.config;

  const save = async (config: Config, shouldSync: boolean) => {
    try {
      onSaved(await api.integrations().update(dataSetId, integration.id, config), shouldSync);
    } catch (error) {
      if (isNotFound(error)) onGone();
      throw error;
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{integration.name} settings</DialogTitle>
        <DialogDescription>{typeName}. {whenChangesApply(integration)}</DialogDescription>
      </DialogHeader>
      {hasFailed && <LoadFailed message="Couldn't check whether this integration can sign in." onRetry={retry} />}
      <IntegrationForm
        dataSetId={dataSetId}
        schema={integration.config_schema}
        type={type}
        isTypeLoading={isLoading}
        integration={integration}
        loadStored={loadStored}
        typeField={(
          <div className="space-y-2">
            <Label htmlFor={id}>Type</Label>
            <Input id={id} value={typeName} readOnly className={readOnlyLook} aria-describedby={`${id}-help`} />
            <p id={`${id}-help`} className="text-small text-fg-tertiary">
              Can't be changed. Add a new integration for another type.
            </p>
          </div>
        )}
        syncOption={integration.syncable && canSync ? {
          label: "Sync after saving",
          help: "Imports again with the new settings.",
          isOnAtFirst: false,
        } : undefined}
        canRenewToken
        submitLabel="Save"
        failure="The settings couldn't be saved."
        save={save}
        onTokenRenewed={onTokenRenewed}
        onCancel={onCancel}
        onPendingChange={onPendingChange}
      />
    </>
  );
}

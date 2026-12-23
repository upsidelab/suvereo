import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Integration, IntegrationType } from "@/lib/types.ts";
import { IntegrationPermissions } from "./hooks/use-integration-permissions.ts";
import { IntegrationForm } from "./integration-form.tsx";
import { purposeOf } from "./integrations.ts";

const api = new ApiClient(authenticationProviderInstance);

interface AddIntegrationProps {
  dataSetId: number;
  types: IntegrationType[];
  initialType: IntegrationType;
  permissions: IntegrationPermissions;
  onAdded: (integration: Integration, shouldSync: boolean) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
}

/** What the dialog for a new integration holds. */
export function AddIntegration({
  dataSetId, types, initialType, permissions: { canChange, canSync }, onAdded, onCancel, onPendingChange,
}: AddIntegrationProps) {
  const [type, setType] = useState(initialType);
  const [isPending, setIsPending] = useState(false);
  const typeRef = useRef<HTMLButtonElement>(null);
  const shownType = useRef(type);
  const id = useId();

  const changePending = useCallback((next: boolean) => {
    setIsPending(next);
    onPendingChange(next);
  }, [onPendingChange]);

  // Another type is another form, which takes the select that was just used with it.
  useEffect(() => {
    if (shownType.current !== type) typeRef.current?.focus();
    shownType.current = type;
  }, [type]);

  const purpose = purposeOf(type);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Add {type.name}</DialogTitle>
        <DialogDescription>
          {[purpose && `${purpose}.`, canChange && "You can change these settings later."].filter(Boolean).join(" ")}
        </DialogDescription>
      </DialogHeader>
      <IntegrationForm
        key={type.type}
        dataSetId={dataSetId}
        schema={type.config_schema}
        type={type}
        typeField={(
          <div className="space-y-2">
            <Label htmlFor={id}>Type</Label>
            <Select
              value={type.type}
              onValueChange={(next) => setType(types.find((option) => option.type === next) ?? type)}
              disabled={isPending}
            >
              <SelectTrigger ref={typeRef} id={id}><SelectValue /></SelectTrigger>
              <SelectContent>
                {types.map((option) => <SelectItem key={option.type} value={option.type}>{option.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        syncOption={type.syncable && canSync ? {
          label: "Start importing now",
          help: "Imports the records right after adding.",
          isOnAtFirst: true,
        } : undefined}
        canRenewToken={canChange}
        submitLabel="Add"
        failure="The integration couldn't be added."
        save={async (config, shouldSync) => onAdded(await api.integrations().create(dataSetId, type.type, config), shouldSync)}
        onCancel={onCancel}
        onPendingChange={changePending}
      />
    </>
  );
}

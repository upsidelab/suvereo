import { ReactNode, useLayoutEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DialogFooter } from "@/components/ui/dialog.tsx";
import { Form } from "@/components/ui/form.tsx";
import { DialogScrollArea } from "@/components/util/dialog-scroll-area.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { JsonSchema } from "@/lib/json-schema.ts";
import { Integration, IntegrationType } from "@/lib/types.ts";
import { ConfigFieldInput } from "./config-form/config-field-input.tsx";
import { Config } from "./config-form/config-fields.ts";
import { useConfigForm } from "./config-form/use-config-form.ts";
import { ConnectButtons } from "./oauth/connect-buttons.tsx";
import { renewalSettled } from "./oauth/renewals.ts";
import { useOAuthConnection } from "./oauth/use-oauth-connection.ts";
import { SyncOption, SyncOptionField } from "./sync-option-field.tsx";

export interface IntegrationFormProps {
  dataSetId: number;
  schema: JsonSchema;
  /** Tells how to sign in. Undefined until the types are loaded. */
  type?: IntegrationType;
  isTypeLoading?: boolean;
  /** Absent for a new one. */
  integration?: Integration;
  /** Reads the settings of the integration again. */
  loadStored?: () => Promise<Config>;
  typeField: ReactNode;
  /** Absent when the type or the person can't sync. */
  syncOption?: SyncOption;
  canRenewToken: boolean;
  submitLabel: string;
  failure: string;
  save: (config: Config, shouldSync: boolean) => Promise<void>;
  onTokenRenewed?: (settings: Config) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
}

export function IntegrationForm({
  dataSetId, schema, type, isTypeLoading, integration, loadStored, typeField, syncOption, canRenewToken, submitLabel, failure,
  save, onTokenRenewed, onCancel, onPendingChange,
}: IntegrationFormProps) {
  const [shouldSync, setShouldSync] = useState(syncOption?.isOnAtFirst ?? false);
  const {
    form, formRef, submitRef, fields, addressField, config, currentConfig, fillIn, submit, error, isFilledIn, isChanged, isPending,
  } = useConfigForm({
    schema,
    type,
    stored: integration?.config,
    loadStored: integration && loadStored && (async () => {
      await renewalSettled(integration.id);
      return loadStored();
    }),
    save: (settings) => save(settings, shouldSync),
    failure,
  });

  const address: string = addressField ? form.watch(addressField.name) : "";
  const connection = useOAuthConnection({
    dataSetId,
    type: type?.type ?? "",
    address,
    saveLabel: submitLabel,
    stored: integration && loadStored && !isFilledIn ? { integrationId: integration.id, loadConfig: loadStored } : undefined,
    config,
    currentConfig,
    // The address goes with its token.
    onSettings: (settings, isStored) => fillIn(isStored || !addressField ? settings : { ...settings, [addressField.key]: address }, isStored),
    onRenewed: onTokenRenewed,
  });
  const hasTokenForAddress = !!addressField && config[addressField.key] === address;
  const canRenew = canRenewToken && hasTokenForAddress && !!type?.oauth_refresh_field && !!config[type.oauth_refresh_field];

  // Before the next event, which could be Escape.
  useLayoutEffect(() => {
    onPendingChange(isPending);
    return () => onPendingChange(false);
  }, [isPending, onPendingChange]);

  return (
    <Form {...form}>
      {integration?.needs_reconnect && connection.state.status !== "connected" && (
        <Alert status="danger">
          <AlertTitle>Sign-in expired</AlertTitle>
          <AlertDescription>
            The token couldn't be renewed anymore.
            {addressField ? " Press Connect to sign in again, then save." : isTypeLoading && " Looking up how to sign in again…"}
          </AlertDescription>
        </Alert>
      )}
      <form ref={formRef} onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <DialogScrollArea className="gap-4">
          {typeField}
          <div data-settings="" className="flex flex-col gap-4 empty:hidden">
            {fields.map((field) => (
              <ConfigFieldInput key={field.name} field={field} isLocked={isPending || (field === addressField && connection.isBusy)}>
                {field === addressField && (
                  <ConnectButtons connection={connection} canConnect={!!address} canRenew={canRenew} isLocked={isPending} />
                )}
              </ConfigFieldInput>
            ))}
          </div>
          {syncOption && <SyncOptionField option={syncOption} isOn={shouldSync} disabled={isPending} onChange={setShouldSync} />}
        </DialogScrollArea>
        {error && <Alert status="danger" className="mb-6 break-words">{error}</Alert>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>Cancel</Button>
          <Button ref={submitRef} type="submit" disabled={!type || isPending || connection.isBusy || (!!integration && !isChanged)}>
            {isPending && <Spinner />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

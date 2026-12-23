import { Alert } from "@/components/ui/alert.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { Integration, IntegrationType } from "@/lib/types.ts";
import { AddIntegrationButton } from "./add-integration-button.tsx";
import { AddIntegration } from "./add-integration.tsx";
import { Config } from "./config-form/config-fields.ts";
import { DeleteIntegrationDialog } from "./delete-integration-dialog.tsx";
import { useDialogState } from "./hooks/use-dialog-state.ts";
import { useIntegrationPermissions } from "./hooks/use-integration-permissions.ts";
import { isInTab, useIntegrationTab } from "./hooks/use-integration-tab.ts";
import { useIntegrationTypes } from "./hooks/use-integration-types.ts";
import { useIntegrations } from "./hooks/use-integrations.ts";
import { useSync } from "./hooks/use-sync.ts";
import { CONNECT_BUTTON, IntegrationDialog } from "./integration-dialog.tsx";
import { IntegrationSettings } from "./integration-settings.tsx";
import { IntegrationsList } from "./integrations-list.tsx";
import { IntegrationsTable } from "./integrations-table.tsx";
import { NoIntegrations } from "./no-integrations.tsx";
import { ViewIntegrationSettings } from "./view-integration-settings.tsx";

/** The integrations of a workspace, and everything one can do with them. */
export function IntegrationManager({ dataSetId }: { dataSetId: number }) {
  const permissions = useIntegrationPermissions(dataSetId);
  const { canAdd, canChange, canSync } = permissions;
  const { status, integrations, retry, refresh, put, remove } = useIntegrations(dataSetId);
  const integrationTypes = useIntegrationTypes(canAdd || canChange);
  const { tab, setTab } = useIntegrationTab();
  const { syncNow, isSyncing, reportSaved } = useSync(dataSetId, refresh);
  const addDialog = useDialogState<IntegrationType>();
  const settingsDialog = useDialogState<{ integration: Integration; isReconnecting: boolean }>();
  const deleteDialog = useDialogState<Integration>();

  const { types, isLoading: isLoadingTypes, hasFailed: haveTypesFailed } = integrationTypes;
  const hasNoTypes = canAdd && !isLoadingTypes && !haveTypesFailed && types.length === 0;
  const canPickType = canAdd && !hasNoTypes && status !== "denied";

  const onAdded = (integration: Integration, shouldSync: boolean) => {
    addDialog.onOpenChange(false);
    put(integration);
    if (!isInTab(integration, tab)) setTab("all");
    reportSaved(integration, "added", shouldSync);
  };

  const onSaved = (integration: Integration, shouldSync: boolean) => {
    settingsDialog.onOpenChange(false);
    put(integration);
    reportSaved(integration, "saved", shouldSync);
  };

  const onTokenRenewed = (settings: Config) => {
    const { integration } = settingsDialog.subject!;
    put({ ...integration, config: { ...integration.config, ...settings }, needs_reconnect: false });
  };

  return (
    <>
      <PageHeading
        title="Integrations"
        description="Connections to external systems. Some bring content in, others give agents tools."
      >
        {canPickType && <AddIntegrationButton integrationTypes={integrationTypes} onPick={addDialog.open} />}
      </PageHeading>

      {hasNoTypes && integrations.length > 0 && (
        <Alert className="mb-4">You can't add integrations yet. No installed plugin offers any.</Alert>
      )}

      <IntegrationsList
        status={status}
        integrations={integrations}
        tab={tab}
        onTabChange={setTab}
        onRetry={retry}
        emptyState={(
          <NoIntegrations
            canAdd={canAdd}
            hasNoTypes={hasNoTypes}
            addButton={<AddIntegrationButton variant="outline" integrationTypes={integrationTypes} onPick={addDialog.open} />}
          />
        )}
      >
        {(shown) => (
          <IntegrationsTable
            integrations={shown}
            permissions={permissions}
            isSyncing={isSyncing}
            actionsFor={(integration) => ({
              onSync: () => syncNow(integration),
              onOpenSettings: () => settingsDialog.open({ integration, isReconnecting: false }),
              onReconnect: () => settingsDialog.open({ integration, isReconnecting: true }),
              onDelete: () => deleteDialog.open(integration),
            })}
          />
        )}
      </IntegrationsList>

      <IntegrationDialog isOpen={addDialog.isOpen} onOpenChange={addDialog.onOpenChange}>
        {(onPendingChange) => addDialog.subject && (
          <AddIntegration
            key={addDialog.key}
            dataSetId={dataSetId}
            types={types}
            initialType={addDialog.subject}
            permissions={permissions}
            onAdded={onAdded}
            onCancel={() => addDialog.onOpenChange(false)}
            onPendingChange={onPendingChange}
          />
        )}
      </IntegrationDialog>

      <IntegrationDialog
        isOpen={settingsDialog.isOpen}
        onOpenChange={settingsDialog.onOpenChange}
        firstFocus={settingsDialog.subject?.isReconnecting ? CONNECT_BUTTON : undefined}
      >
        {(onPendingChange) => settingsDialog.subject && (canChange ? (
          <IntegrationSettings
            key={settingsDialog.key}
            dataSetId={dataSetId}
            integration={settingsDialog.subject.integration}
            integrationTypes={integrationTypes}
            canSync={canSync}
            onSaved={onSaved}
            onGone={refresh}
            onTokenRenewed={onTokenRenewed}
            onCancel={() => settingsDialog.onOpenChange(false)}
            onPendingChange={onPendingChange}
          />
        ) : (
          <ViewIntegrationSettings
            key={settingsDialog.key}
            integration={settingsDialog.subject.integration}
            onClose={() => settingsDialog.onOpenChange(false)}
          />
        ))}
      </IntegrationDialog>

      {deleteDialog.subject && (
        <DeleteIntegrationDialog
          integration={deleteDialog.subject}
          isOpen={deleteDialog.isOpen}
          onOpenChange={deleteDialog.onOpenChange}
          onDeleted={() => remove(deleteDialog.subject!.id)}
        />
      )}
    </>
  );
}

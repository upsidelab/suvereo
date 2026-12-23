import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { Integration } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";
import { IntegrationPermissions } from "./hooks/use-integration-permissions.ts";
import { IntegrationIcon } from "./integration-icon.tsx";
import { IntegrationActions, IntegrationMenu } from "./integration-menu.tsx";
import { isPluginMissing, problemOf, purposeOf, typeNameOf } from "./integrations.ts";

const NOTHING = <><span aria-hidden="true">–</span><span className="sr-only">None</span></>;

interface IntegrationRowProps {
  integration: Integration;
  permissions: IntegrationPermissions;
  /** Some row of the list has a problem. */
  showsStatus: boolean;
  isSyncing: boolean;
  actions: IntegrationActions;
}

export function IntegrationRow({ integration, permissions, showsStatus, isSyncing, actions }: IntegrationRowProps) {
  const { name, syncable, configurable, needs_reconnect } = integration;
  const { canChange, canSync } = permissions;
  const problem = problemOf(integration, canChange);
  const purpose = purposeOf(integration);
  const typeName = typeNameOf(integration);
  const status = problem && <StatusIndicator status="danger" {...problem} />;
  const reconnect = needs_reconnect && configurable && canChange && !isPluginMissing(integration) && (
    <Button variant="outline" size="sm" onClick={actions.onReconnect}>
      Reconnect<span className="sr-only"> {name}</span>
    </Button>
  );

  return (
    <TableRow className="group [&:has([data-state=open])>td]:bg-surface-hover">
      <TableCell className="max-w-0">
        <div className="flex items-center gap-3 max-lg:items-start">
          <IntegrationIcon integration={integration} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 lg:min-h-10 lg:justify-center">
            <span className="text-body font-medium max-lg:break-words lg:truncate">{name}</span>
            {typeName && <span className="truncate text-fg-tertiary">{typeName}</span>}
            {purpose && <span className={cn("text-fg-tertiary", showsStatus ? "xl:hidden" : "lg:hidden")}>{purpose}</span>}
            {problem && (
              <div className="mt-2 flex flex-col items-start gap-3 lg:hidden">
                {status}
                {reconnect}
              </div>
            )}
          </div>
        </div>
      </TableCell>
      {showsStatus && <TableCell className="max-w-0 text-fg-tertiary max-lg:hidden">{status ?? NOTHING}</TableCell>}
      <TableCell className={cn("text-fg-tertiary", showsStatus ? "max-xl:hidden" : "max-lg:hidden")}>{purpose ?? NOTHING}</TableCell>
      <TableCell className="whitespace-nowrap max-lg:align-top">
        <div className="flex items-center justify-end gap-2">
          {reconnect && <span className="max-lg:hidden">{reconnect}</span>}
          {syncable && canSync && !reconnect && (
            <Button
              variant="outline"
              size="sm"
              aria-disabled={isSyncing}
              onClick={actions.onSync}
              className={cn(
                "max-lg:hidden [@media(hover:none)]:hidden",
                !isSyncing && "opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 group-has-[[data-state=open]]:opacity-100",
              )}
            >
              {isSyncing ? <Spinner /> : <RefreshCw aria-hidden="true" />}
              Sync now<span className="sr-only"> {name}</span>
            </Button>
          )}
          <IntegrationMenu integration={integration} permissions={permissions} isSyncing={isSyncing} actions={actions} />
        </div>
      </TableCell>
    </TableRow>
  );
}

import { MoreHorizontal, RefreshCw, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Integration } from "@/lib/types.ts";
import { IntegrationPermissions } from "./hooks/use-integration-permissions.ts";

export interface IntegrationActions {
  onSync: () => void;
  onOpenSettings: () => void;
  onReconnect: () => void;
  onDelete: () => void;
}

interface IntegrationMenuProps {
  integration: Integration;
  permissions: IntegrationPermissions;
  isSyncing: boolean;
  actions: IntegrationActions;
}

export function IntegrationMenu({ integration, permissions, isSyncing, actions }: IntegrationMenuProps) {
  const { name, syncable, configurable } = integration;
  const { canChange, canDelete, canSync } = permissions;
  const isSyncShown = syncable && canSync;
  if (!isSyncShown && !configurable && !canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {isSyncShown && (
          <DropdownMenuItem disabled={isSyncing} onSelect={actions.onSync}><RefreshCw aria-hidden="true" />Sync now</DropdownMenuItem>
        )}
        {configurable && (
          <DropdownMenuItem onSelect={actions.onOpenSettings}>
            <SlidersHorizontal aria-hidden="true" />{canChange ? "Integration settings" : "View settings"}
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            {(isSyncShown || configurable) && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onSelect={actions.onDelete}>
              <Trash2 aria-hidden="true" />Delete integration…
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

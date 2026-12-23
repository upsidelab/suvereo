import { CircleAlert, FileText, Plug, Server } from "lucide-react";
import { Integration } from "@/lib/types.ts";
import { isPluginMissing } from "./integrations.ts";

function iconOf(integration: Integration) {
  const { syncable, provides_tools } = integration;
  if (isPluginMissing(integration)) return CircleAlert;
  if (syncable === provides_tools) return Plug;
  return syncable ? FileText : Server;
}

export function IntegrationIcon({ integration }: { integration: Integration }) {
  const Icon = iconOf(integration);
  return (
    <span
      aria-hidden="true"
      className="flex size-tile shrink-0 items-center justify-center rounded-control bg-surface-tray text-icon transition-colors duration-fast group-hover:bg-surface-panel group-has-[[data-state=open]]:bg-surface-panel"
    >
      <Icon className="size-4" />
    </span>
  );
}

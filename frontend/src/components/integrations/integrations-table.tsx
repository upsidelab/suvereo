import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Integration } from "@/lib/types.ts";
import { IntegrationPermissions } from "./hooks/use-integration-permissions.ts";
import { IntegrationActions } from "./integration-menu.tsx";
import { IntegrationRow } from "./integration-row.tsx";
import { hasProblem, problemsFirst } from "./integrations.ts";

interface IntegrationsTableProps {
  integrations: Integration[];
  permissions: IntegrationPermissions;
  isSyncing: (id: number) => boolean;
  actionsFor: (integration: Integration) => IntegrationActions;
}

export function IntegrationsTable({ integrations, permissions, isSyncing, actionsFor }: IntegrationsTableProps) {
  const showsStatus = integrations.some(hasProblem);

  return (
    <Table aria-label="Integrations">
      <TableHeader>
        <TableRow>
          <TableHead className={showsStatus ? "w-full lg:w-[45%] xl:w-[36%]" : "w-full lg:w-[45%]"}>Name</TableHead>
          {showsStatus && <TableHead className="max-lg:hidden lg:w-[30%]">Status</TableHead>}
          <TableHead className={showsStatus ? "max-xl:hidden" : "max-lg:hidden"}>What it does</TableHead>
          <TableHead><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {problemsFirst(integrations).map((integration) => (
          <IntegrationRow
            key={integration.id}
            integration={integration}
            permissions={permissions}
            showsStatus={showsStatus}
            isSyncing={isSyncing(integration.id)}
            actions={actionsFor(integration)}
          />
        ))}
      </TableBody>
    </Table>
  );
}

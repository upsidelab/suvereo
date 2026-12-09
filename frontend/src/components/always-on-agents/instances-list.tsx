import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DEFAULT_PAGE_PARAM, PaginatedTable } from "@/components/util/paginated-table.tsx";
import { InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { INSTANCE_STATUS_LABELS } from "@/components/always-on-agents/status-styles.ts";
import { StartInstanceModal } from "@/components/always-on-agents/start-instance-modal.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnInstance, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";

const api = new ApiClient(authenticationProviderInstance);

const STATUSES = Object.keys(INSTANCE_STATUS_LABELS) as AlwaysOnInstanceStatus[];

export function InstancesList() {
  const { availableAgents, dataSetId, hasDataSetPermission } = useApplicationContext()!;
  const canCreate = hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE);
  const canViewAll = hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const agentId = searchParams.get("agent_id") ? Number(searchParams.get("agent_id")) : undefined;
  const status = (searchParams.get("status") as AlwaysOnInstanceStatus | null) ?? undefined;
  const hasActiveFilters = !!(agentId || status);

  const [hasItems, setHasItems] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const agentName = (id: number) => availableAgents.find(a => a.id === id)?.name ?? `Agent #${id}`;

  const setFilter = (key: string, value: string | undefined) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete(DEFAULT_PAGE_PARAM);
      return next;
    });
  };

  const loadItems = useCallback(async (page: number) => {
    if (dataSetId === null) return undefined;
    const result = await api.alwaysOnAgents().listInstances({ datasetId: dataSetId, agentId, status }, page);
    setHasItems(result.count > 0);
    return result;
  }, [dataSetId, agentId, status]);

  return (
    <div>
      <div className="flex flex-wrap-reverse items-center gap-3 gap-y-10 mb-6">
        {(hasItems || hasActiveFilters) && (
          <>
            <Select value={agentId?.toString() ?? "all"} onValueChange={v => setFilter("agent_id", v === "all" ? undefined : v)}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All agents" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All agents</SelectItem>
                {availableAgents.map(a => <SelectItem key={a.id} value={a.id.toString()}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={status ?? "all"} onValueChange={v => setFilter("status", v === "all" ? undefined : v)}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map(s => <SelectItem key={s} value={s}>{INSTANCE_STATUS_LABELS[s]}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        )}

        {canCreate && (
          <Button className="ml-auto shrink-0" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />Start agent
          </Button>
        )}
      </div>

      <PaginatedTable
        loadItems={loadItems}
        noItemsMessage={hasActiveFilters ? "No always-on agents match your criteria" : "No always-on agents started yet"}
        tableHeaders={canViewAll
          ? ["Status", "Agent", "Definition", "Owner", "Started"]
          : ["Status", "Agent", "Definition", "Started"]}
        tableHeaderWidths={canViewAll ? ["12%", "22%", "22%", "24%", "20%"] : ["12%", "30%", "30%", "28%"]}
        tableRow={(item: AlwaysOnInstance) => (
          <TableRow
            key={item.id}
            onClick={() => navigate(`/data-sets/${dataSetId}/always-on-agents/${item.id}`)}
            className="cursor-pointer"
          >
            <TableCell><InstanceStatusBadge status={item.status} /></TableCell>
            <TableCell>{agentName(item.agentId)}</TableCell>
            <TableCell className="font-mono text-sm">{item.alwaysOnAgentKey}</TableCell>
            {canViewAll && <TableCell>{item.ownerEmail}</TableCell>}
            <TableCell>{new Date(item.createdAt).toLocaleString("en-US")}</TableCell>
          </TableRow>
        )}
      />

      <StartInstanceModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}

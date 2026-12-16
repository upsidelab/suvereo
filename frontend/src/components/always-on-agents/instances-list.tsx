import { MouseEvent, useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, SettingsIcon } from "lucide-react";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DEFAULT_PAGE_PARAM, PaginatedTable } from "@/components/util/paginated-table.tsx";
import { InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { INSTANCE_STATUS_LABELS } from "@/components/always-on-agents/status-styles.ts";
import { acceptsUserMessages } from "@/components/always-on-agents/chat-history.ts";
import { ConversationButton } from "@/components/always-on-agents/conversation-button.tsx";
import { StartInstanceModal } from "@/components/always-on-agents/start-instance-modal.tsx";
import { InstanceManager } from "@/components/always-on-agents/instance-manager.tsx";
import { useCanManageInstance } from "@/components/always-on-agents/hooks/use-can-manage-instance.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnInstance, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";

const api = new ApiClient(authenticationProviderInstance);

const ACTIVE = "active";
const ALL = "all";
const STATUS_OPTIONS: [string, string][] = [
  [ACTIVE, "Active"],
  [ALL, "All statuses"],
  ...(Object.keys(INSTANCE_STATUS_LABELS) as AlwaysOnInstanceStatus[]).map((s): [string, string] => [s, INSTANCE_STATUS_LABELS[s]]),
];

export function InstancesList() {
  const { availableAgents, dataSetId, hasDataSetPermission } = useApplicationContext()!;
  const canCreate = hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE);
  const canViewAll = hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL);
  const canPushEvents = hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const agentId = searchParams.get("agent_id") ? Number(searchParams.get("agent_id")) : undefined;
  const status = searchParams.get("status") ?? undefined;
  const hasActiveFilters = !!(agentId || status);

  const [modalOpen, setModalOpen] = useState(false);
  const [managed, setManaged] = useState<AlwaysOnInstance | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const canManageInstance = useCanManageInstance();

  const agentName = (id: number) => availableAgents.find(a => a.id === id)?.name ?? `Agent #${id}`;

  const canConverse = (item: AlwaysOnInstance) => acceptsUserMessages(item.acceptedEventTypes)
    && item.status !== "terminated"
    && item.isOwner
    && canPushEvents;

  const openManager = (event: MouseEvent, item: AlwaysOnInstance) => {
    event.stopPropagation();
    setManaged(item);
  };

  const openConversation = (event: MouseEvent, item: AlwaysOnInstance) => {
    event.stopPropagation();
    navigate(`/data-sets/${dataSetId}/always-on-agents/${item.id}/conversation`);
  };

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
    return result;
  }, [dataSetId, agentId, status]);

  return (
    <div>
      <div className="flex flex-wrap-reverse items-center gap-3 gap-y-10 mb-6">
        <>
            <Select value={agentId?.toString() ?? "all"} onValueChange={v => setFilter("agent_id", v === "all" ? undefined : v)}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All agents" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All agents</SelectItem>
                {availableAgents.map(a => <SelectItem key={a.id} value={a.id.toString()}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={status ?? ACTIVE} onValueChange={v => setFilter("status", v === ACTIVE ? undefined : v)}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
        </>

        {canCreate && (
          <Button className="ml-auto shrink-0" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />Start agent
          </Button>
        )}
      </div>

      <PaginatedTable
        loadItems={loadItems}
        itemsReloadDependencies={refreshKey}
        noItemsMessage={hasActiveFilters ? "No always-on agents match your criteria" : "No active always-on agents"}
        tableHeaders={canViewAll
          ? ["Status", "Agent", "Definition", "Started by", "Started", "Actions"]
          : ["Status", "Agent", "Definition", "Started", "Actions"]}
        tableHeaderWidths={canViewAll ? ["12%", "22%", "22%", "24%", "19%", "1%"] : ["12%", "30%", "30%", "27%", "1%"]}
        tableRow={(item: AlwaysOnInstance) => (
          <TableRow
            key={item.id}
            onClick={() => navigate(`/data-sets/${dataSetId}/always-on-agents/${item.id}`)}
            className="cursor-pointer"
          >
            <TableCell><InstanceStatusBadge status={item.status} /></TableCell>
            <TableCell>{agentName(item.agentId)}</TableCell>
            <TableCell className="font-mono text-sm">{item.alwaysOnAgentKey}</TableCell>
            {canViewAll && <TableCell>{item.createdByUserEmail}</TableCell>}
            <TableCell>{new Date(item.createdAt).toLocaleString("en-US")}</TableCell>
            <TableCell>
              <div className="flex items-center justify-end gap-2">
                <ConversationButton
                  acceptsUserMessages={acceptsUserMessages(item.acceptedEventTypes)}
                  canConverse={canConverse(item)}
                  onOpen={event => openConversation(event, item)}
                />
                {canManageInstance(item) && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline" size="sm" onClick={event => openManager(event, item)}>
                        <SettingsIcon className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Manage</p>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            </TableCell>
          </TableRow>
        )}
      />

      <StartInstanceModal open={modalOpen} onOpenChange={setModalOpen} />

      {managed && (
        <InstanceManager
          instance={managed}
          open
          onOpenChange={open => {
            if (!open) {
              setManaged(null);
              setRefreshKey(key => key + 1);
            }
          }}
          onStatusChanged={status => setManaged(current => current && { ...current, status })}
        />
      )}
    </div>
  );
}

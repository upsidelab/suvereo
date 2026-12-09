import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { DEFAULT_PAGE_PARAM, PaginatedTable } from "@/components/util/paginated-table.tsx";
import { EventStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { EVENT_STATUS_LABELS } from "@/components/always-on-agents/status-styles.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AlwaysOnEvent, AlwaysOnEventPriority, AlwaysOnEventStatus } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

const STATUSES = Object.keys(EVENT_STATUS_LABELS) as AlwaysOnEventStatus[];
const PRIORITY_LABELS: Record<AlwaysOnEventPriority, string> = { high: "High", normal: "Normal", low: "Low" };
const PRIORITIES = Object.keys(PRIORITY_LABELS) as AlwaysOnEventPriority[];

interface EventsTableProps {
  instanceId: number;
}

export function EventsTable({ instanceId }: EventsTableProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = (searchParams.get("status") as AlwaysOnEventStatus | null) ?? undefined;
  const priority = (searchParams.get("priority") as AlwaysOnEventPriority | null) ?? undefined;
  const hasActiveFilters = !!(status || priority);
  const [hasItems, setHasItems] = useState(false);

  const setFilter = (key: string, value: string | undefined) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete(DEFAULT_PAGE_PARAM);
      return next;
    });
  };

  const loadItems = useCallback(
    async (page: number) => {
      const result = await api.alwaysOnAgents().listEvents(instanceId, { status, priority }, page);
      setHasItems(result.count > 0);
      return result;
    },
    [instanceId, status, priority]
  );

  return (
    <div>
      {(hasItems || hasActiveFilters) && (
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <Select value={status ?? "all"} onValueChange={v => setFilter("status", v === "all" ? undefined : v)}>
            <SelectTrigger className="w-48"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map(s => <SelectItem key={s} value={s}>{EVENT_STATUS_LABELS[s]}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={priority ?? "all"} onValueChange={v => setFilter("priority", v === "all" ? undefined : v)}>
            <SelectTrigger className="w-48"><SelectValue placeholder="All priorities" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              {PRIORITIES.map(p => <SelectItem key={p} value={p}>{PRIORITY_LABELS[p]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <PaginatedTable
        loadItems={loadItems}
        noItemsMessage={hasActiveFilters ? "No events match your criteria" : "No events yet"}
        tableHeaders={["Status", "Type", "Priority", "Attempts", "Received", "Input"]}
        tableHeaderWidths={["11%", "17%", "9%", "9%", "17%", "37%"]}
        tableRow={(event: AlwaysOnEvent) => (
          <TableRow key={event.id}>
            <TableCell><EventStatusBadge status={event.status} /></TableCell>
            <TableCell className="font-mono text-sm">{event.type}</TableCell>
            <TableCell className="capitalize">{event.priority}</TableCell>
            <TableCell>{event.attempts}</TableCell>
            <TableCell>{new Date(event.createdAt).toLocaleString("en-US")}</TableCell>
            <TableCell className="font-mono text-xs max-w-0 truncate" title={JSON.stringify(event.input)}>
              {JSON.stringify(event.input)}
            </TableCell>
          </TableRow>
        )}
      />
    </div>
  );
}

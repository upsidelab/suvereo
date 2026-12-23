import { useCallback, useState } from "react";
import { AlertTriangle, Eye, Plus, Settings, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { agentPath, agentSettingsPath } from "@/components/agent/agent-paths.ts";
import { DeleteAgentDialog } from "@/components/agent/delete-agent-dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import { PAGE_SIZE, PaginatedTable } from "@/components/util/paginated-table.tsx";
import { useDialogState } from "@/hooks/use-dialog-state.ts";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { Agent, PaginatedResult } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AddAgentDialog } from "./add-agent-dialog.tsx";
import { useAgentTypes } from "./hooks/use-agent-types.ts";

const api = new ApiClient(authenticationProviderInstance);

export default function AgentsTable() {
  const { dataSetId, removeAgent, hasDataSetPermission } = useApplicationContext()!;
  const canAddAgents = hasDataSetPermission(PERMISSIONS.AGENT.ADD);
  const canChangeAgents = hasDataSetPermission(PERMISSIONS.AGENT.CHANGE);
  const canDeleteAgents = hasDataSetPermission(PERMISSIONS.AGENT.DELETE);
  const agentTypes = useAgentTypes(canAddAgents);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [version, setVersion] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const deleteDialog = useDialogState<Agent>();
  const navigate = useNavigate();

  const fetchAgents = useCallback(async (page: number): Promise<PaginatedResult<Agent> | undefined> => {
    if (dataSetId === null) {
      return;
    }

    try {
      const agents = await api.agents().getDatasetAvailableAgents(dataSetId);
      setIsAccessDenied(false);
      return {
        results: agents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        count: agents.length
      };
    } catch (loadError) {
      if (loadError instanceof ApiError && [403, 404].includes(loadError.response.status)) {
        setIsAccessDenied(true);
        return undefined;
      }
      throw loadError;
    }
  }, [dataSetId]);

  const onDeleted = (agentId: number) => {
    setVersion((current) => current + 1);
    removeAgent(agentId);
  };

  if (dataSetId === null) {
    return null;
  }

  return (
    <>
      {canAddAgents && (
        <div className="flex items-center justify-end mb-6">
          <Button onClick={() => setIsAdding(true)}><Plus aria-hidden="true" />Add agent</Button>
        </div>
      )}

      {isAccessDenied ? (
        <div className="text-center py-12">
          <p className="text-lg font-medium text-fg-tertiary">You don't have permission to view the agents of this workspace.</p>
        </div>
      ) : (
        <PaginatedTable
          loadItems={fetchAgents}
          itemsReloadDependencies={version}
          noItemsMessage="You haven't configured any agents yet"
          tableHeaders={["Name", "Description", "Type", "Action"]}
          tableRow={(item, index) => {
            return (<TableRow key={index}>
              <TableCell>
                <div className="flex items-center gap-2">
                  {item.corrupted && <AlertTriangle className="h-4 w-4 text-status-warning-dot" />}
                  <Link to={agentPath(dataSetId, item.id)} className="rounded-xs font-medium underline-offset-4 focus-ring hover:underline">
                    {item.name}
                  </Link>
                </div>
              </TableCell>
              <TableCell className="max-w-[200px]">
                {item.description ? (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="truncate cursor-default">
                          {item.description}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-sm">
                        <p className="whitespace-pre-wrap">{item.description}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className={"w-1/4"}>
                {item.agent_type_name || item.agent_type}
              </TableCell>
              <TableCell className="text-right w-1">
                <div className="flex justify-end space-x-2">
                  <ButtonWithTooltip
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(agentSettingsPath(dataSetId, item.id))}
                    tooltip={canChangeAgents ? "Agent settings" : "View settings"}
                  >
                    {canChangeAgents ? <Settings /> : <Eye />}
                  </ButtonWithTooltip>
                  {canDeleteAgents && (
                    <ButtonWithTooltip
                      variant="outline"
                      size="sm"
                      onClick={() => deleteDialog.open(item)}
                      tooltip="Delete"
                    >
                      <Trash2 />
                    </ButtonWithTooltip>
                  )}
                </div>
              </TableCell>
            </TableRow>)
          }}
        />
      )}

      <AddAgentDialog dataSetId={dataSetId} agentTypes={agentTypes} isOpen={isAdding} onOpenChange={setIsAdding} />
      {deleteDialog.subject && (
        <DeleteAgentDialog
          key={deleteDialog.key}
          agent={deleteDialog.subject}
          isOpen={deleteDialog.isOpen}
          onOpenChange={deleteDialog.onOpenChange}
          onDeleted={() => onDeleted(deleteDialog.subject!.id)}
        />
      )}
    </>
  );
}

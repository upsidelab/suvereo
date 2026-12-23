import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { DeleteAgentDialog } from "@/components/agent/delete-agent-dialog.tsx";
import { useAgentPermissions } from "@/components/agent/hooks/use-agent-permissions.ts";
import { Button, ButtonProps } from "@/components/ui/button.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { useDialogState } from "@/hooks/use-dialog-state.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { ListedAgent } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AddAgentDialog } from "./add-agent-dialog.tsx";
import { AgentsList } from "./agents-list.tsx";
import { AgentsTable } from "./agents-table.tsx";
import { useAgentTypes } from "./hooks/use-agent-types.ts";
import { useAgents } from "./hooks/use-agents.ts";
import { NoAgents } from "./no-agents.tsx";

/** The agents of a workspace, and everything one can do with them. */
export function AgentManager({ dataSetId }: { dataSetId: number }) {
  const { hasDataSetPermission, removeAgent } = useApplicationContext()!;
  const canAdd = hasDataSetPermission(PERMISSIONS.AGENT.ADD, dataSetId);
  const permissions = useAgentPermissions(dataSetId);
  const { status, agents, retry } = useAgents();
  const agentTypes = useAgentTypes(canAdd);
  const [isAdding, setIsAdding] = useState(false);
  const deleteDialog = useDialogState<ListedAgent>();
  const listRef = useRef<HTMLDivElement>(null);

  // The button that was used goes away, and would take the focus with it.
  const focusList = () => listRef.current?.focus({ preventScroll: true });
  const addButton = (variant: ButtonProps["variant"]) => canAdd && (
    <Button variant={variant} onClick={() => setIsAdding(true)}><Plus aria-hidden="true" />Add agent</Button>
  );

  return (
    <>
      <PageHeading title="Agents" description="They answer people in Chat and run agentic executions for other systems.">
        {status !== "denied" && addButton("default")}
      </PageHeading>

      <AgentsList
        ref={listRef}
        status={status}
        onRetry={() => {
          focusList();
          void retry();
        }}
      >
        {agents.length === 0 ? <NoAgents addButton={addButton("outline")} /> : (
          <AgentsTable
            dataSetId={dataSetId}
            agents={agents}
            agentTypes={agentTypes}
            permissions={permissions}
            onDelete={deleteDialog.open}
          />
        )}
      </AgentsList>

      <AddAgentDialog dataSetId={dataSetId} agentTypes={agentTypes} isOpen={isAdding} onOpenChange={setIsAdding} />
      {deleteDialog.subject && (
        <DeleteAgentDialog
          key={deleteDialog.key}
          agent={deleteDialog.subject}
          isOpen={deleteDialog.isOpen}
          onOpenChange={deleteDialog.onOpenChange}
          onDeleted={() => removeAgent(deleteDialog.subject!.id)}
        />
      )}
    </>
  );
}

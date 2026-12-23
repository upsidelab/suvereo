import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { DeleteAgentDialog } from "@/components/agent/delete-agent-dialog.tsx";
import { useAgentPermissions } from "@/components/agent/hooks/use-agent-permissions.ts";
import { GetStartedCard } from "@/components/get-started/get-started-card.tsx";
import { useCardPlace } from "@/components/get-started/hooks/use-card-place.ts";
import { useGetStarted } from "@/components/get-started/hooks/use-get-started.ts";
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
  const { currentDataSet, hasDataSetPermission, removeAgent } = useApplicationContext()!;
  const canAdd = hasDataSetPermission(PERMISSIONS.AGENT.ADD, dataSetId);
  const permissions = useAgentPermissions(dataSetId);
  const { status, agents, retry } = useAgents();
  const agentTypes = useAgentTypes(canAdd);
  const workingAgents = agents.filter(({ corrupted }) => !corrupted);
  const isListUnknown = status === "loading" && agents.length === 0;
  const getStarted = useGetStarted(dataSetId, isListUnknown ? undefined : workingAgents.length > 0);
  const hasListToShow = status === "ready" && agents.length > 0;
  const cardPlace = useCardPlace(hasListToShow, getStarted.isLoading);
  const [isAdding, setIsAdding] = useState(false);
  const deleteDialog = useDialogState<ListedAgent>();
  const listRef = useRef<HTMLDivElement>(null);

  // The button that was used goes away, and would take the focus with it.
  const focusList = () => listRef.current?.focus({ preventScroll: true });
  const addButton = (variant: ButtonProps["variant"]) => canAdd && (
    <Button variant={variant} onClick={() => setIsAdding(true)}><Plus aria-hidden="true" />Add agent</Button>
  );

  const card = cardPlace && getStarted.steps && currentDataSet && (
    <GetStartedCard
      dataSet={currentDataSet}
      agents={workingAgents}
      steps={getStarted.steps}
      onHide={() => {
        focusList();
        getStarted.hide();
      }}
    />
  );

  return (
    <>
      <PageHeading title="Agents" description="They answer people in Chat and run agentic executions for other systems.">
        {status !== "denied" && addButton(card || getStarted.isLoading ? "outline" : "default")}
      </PageHeading>

      {cardPlace === "above" && card && <div className="mb-10">{card}</div>}

      <AgentsList
        ref={listRef}
        // Waits a moment for the card, so that both come at once.
        status={hasListToShow && !cardPlace ? "loading" : status}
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

      {cardPlace === "below" && card && <div className="mt-10">{card}</div>}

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

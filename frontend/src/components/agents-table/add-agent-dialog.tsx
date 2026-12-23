import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { agentPath } from "@/components/agent/agent-paths.ts";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AddAgentForm } from "./add-agent-form.tsx";
import { AgentTypes } from "./hooks/use-agent-types.ts";

function focusFirst(event: Event) {
  const dialog = event.currentTarget as HTMLElement;
  const [type, name] = ["[role=combobox]:not([disabled])", "input"].map((selector) => dialog.querySelector<HTMLElement>(selector));
  event.preventDefault();
  ((name as HTMLInputElement | null)?.value ? name : type ?? dialog)?.focus();
}

interface AddAgentDialogProps {
  dataSetId: number;
  agentTypes: AgentTypes;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/** Adds an agent and opens its page. */
export function AddAgentDialog({ dataSetId, agentTypes, isOpen, onOpenChange }: AddAgentDialogProps) {
  const { putAgent } = useApplicationContext()!;
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const onAdded = (agent: AgentDetails) => {
    toast.success(`${agent.name} added`);
    putAgent(agent);
    const hasLeft = !contentRef.current;
    if (!hasLeft) navigate(agentPath(dataSetId, agent.id));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent
        ref={contentRef}
        closeDisabled={isPending}
        onOpenAutoFocus={focusFirst}
        className="flex max-h-[calc(100dvh-2rem)] flex-col focus:outline-none"
      >
        <DialogHeader>
          <DialogTitle>Add agent</DialogTitle>
          <DialogDescription>Choose a type, a name and what the type needs to start. The rest is in Settings.</DialogDescription>
        </DialogHeader>
        <AddAgentForm
          dataSetId={dataSetId}
          agentTypes={agentTypes}
          onAdded={onAdded}
          onCancel={() => onOpenChange(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}

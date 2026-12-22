import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { RunForm } from "./run-form/run-form.tsx";
import { RunType, RunTypePicker } from "./run-form/run-type-picker.tsx";
import { RunDraft } from "./run-form/use-start-run.ts";
import { AgentRunTypes, useRunTypes } from "./run-types.ts";

/** An earlier run, for "Run again". */
export interface InitialRun {
  agentId: number;
  executionKey: string;
  input: Record<string, unknown>;
  /** That run had uploaded files, which a new run doesn't get. */
  hadFiles?: boolean;
}

export interface NewRunDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: InitialRun;
}

function findRunType(agents: AgentRunTypes[], { agentId, executionKey }: InitialRun): RunType | null {
  const found = agents.find(({ agent }) => agent.id === agentId);
  const definition = found?.definitions.find(({ key }) => key === executionKey);
  return found && definition ? { agent: found.agent, definition } : null;
}

interface NewRunProps extends Pick<NewRunDialogProps, "initial"> {
  onClose: () => void;
  onPendingChange: (isPending: boolean) => void;
}

function NewRun({ initial, onClose, onPendingChange }: NewRunProps) {
  const runTypes = useRunTypes(true);
  const { isLoading, hasFailed, agents } = runTypes;
  const [picked, setPicked] = useState<RunType | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [draft, setDraft] = useState<{ runType: RunType; values: RunDraft } | null>(null);

  if (isLoading) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>New run</DialogTitle>
          <DialogDescription>Looking up what your agents can run.</DialogDescription>
        </DialogHeader>
        <Spinner className="mx-auto my-8 text-icon" />
      </>
    );
  }

  const repeated = initial ? findRunType(agents, initial) : null;
  const all = agents.flatMap(({ agent, definitions }) => definitions.map((definition) => ({ agent, definition })));
  const only = all.length === 1 && !hasFailed && !initial ? all[0] : null;
  const runType = isPicking ? null : picked ?? repeated ?? only;

  if (!runType) {
    const isGone = initial && !repeated && !hasFailed;
    const agentName = agents.find(({ agent }) => agent.id === initial?.agentId)?.agent.name;
    const notice = !isGone ? null : agentName
      ? `${agentName} no longer offers this run type, so the run can't be repeated.`
      : "The agent of this run is no longer in this workspace, so the run can't be repeated.";
    return (
      <RunTypePicker
        runTypes={runTypes}
        initial={draft?.runType ?? null}
        notice={notice}
        onPick={(next) => {
          setPicked(next);
          setIsPicking(false);
        }}
        onCancel={onClose}
      />
    );
  }

  const isRepeat = runType.definition === repeated?.definition && runType.agent.id === repeated.agent.id;
  const isDraft = runType.definition === draft?.runType.definition && runType.agent.id === draft.runType.agent.id;
  return (
    <RunForm
      runType={runType}
      draft={isDraft ? draft.values : undefined}
      input={isRepeat ? initial?.input : undefined}
      hadFiles={isRepeat && initial?.hadFiles === true}
      onBack={only || repeated ? undefined : (values) => {
        setDraft({ runType, values });
        setIsPicking(true);
      }}
      onCancel={onClose}
      onStarted={onClose}
      onPendingChange={onPendingChange}
    />
  );
}

export function NewRunDialog({ open, onOpenChange, initial }: NewRunDialogProps) {
  const [isPending, setIsPending] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent closeDisabled={isPending} className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col">
        <NewRun initial={initial} onClose={() => onOpenChange(false)} onPendingChange={setIsPending} />
      </DialogContent>
    </Dialog>
  );
}

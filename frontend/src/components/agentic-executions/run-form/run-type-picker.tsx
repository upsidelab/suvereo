import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { DialogScrollArea } from "@/components/util/dialog-scroll-area.tsx";
import { joined } from "@/lib/text.ts";
import { cn } from "@/lib/utils.ts";
import { AgentRunTypes, RunTypes } from "../run-types.ts";

export interface RunType extends Pick<AgentRunTypes, "agent"> {
  definition: AgentRunTypes["definitions"][number];
}

const isSame = (one: RunType, other: RunType | null) =>
  one.agent.id === other?.agent.id && one.definition.key === other.definition.key;

function withoutRunTypes(names: string[]): string {
  return names.length === 1
    ? `${names[0]} has no run types, so it isn't listed.`
    : `${joined(names, "and")} have no run types, so they aren't listed.`;
}

export interface RunTypePickerProps {
  runTypes: RunTypes;
  initial: RunType | null;
  /** Why an earlier run can't be repeated. */
  notice: string | null;
  onPick: (runType: RunType) => void;
  onCancel: () => void;
}

export function RunTypePicker({ runTypes, initial, notice, onPick, onCancel }: RunTypePickerProps) {
  const groups = runTypes.agents.filter(({ definitions }) => definitions.length > 0);
  const others = runTypes.agents.filter(({ definitions }) => definitions.length === 0);
  const [picked, setPicked] = useState<RunType | null>(
    initial ?? (groups.length > 0 ? { agent: groups[0].agent, definition: groups[0].definitions[0] } : null),
  );
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("input:checked, button")?.focus();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (picked) onPick(picked);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>New run</DialogTitle>
        <DialogDescription>
          {runTypes.isEmpty ? "No agent in this workspace has a run type." : "Pick what to run, grouped by the agent that runs it."}
        </DialogDescription>
      </DialogHeader>
      <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-col">
        <DialogScrollArea className="gap-6">
          {notice && <Alert status="warning">{notice}</Alert>}
          {groups.map(({ agent, definitions }) => (
            <div key={agent.id} role="group" aria-labelledby={`${id}-${agent.id}`} className="flex flex-col gap-2">
              <span id={`${id}-${agent.id}`} className="text-small font-medium text-fg-secondary">{agent.name}</span>
              {definitions.map((definition) => {
                const runType = { agent, definition };
                const isPicked = isSame(runType, picked);
                return (
                  <label
                    key={definition.key}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-card border p-4 transition-colors duration-fast",
                      isPicked
                        ? "border-brand-solid bg-brand-subtle ring-1 ring-inset ring-brand-solid"
                        : "border-line-control hover:bg-surface-hover",
                    )}
                  >
                    <input
                      type="radio"
                      name={id}
                      checked={isPicked}
                      onChange={() => setPicked(runType)}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-line-input bg-surface-panel focus-ring checked:border-[5px] checked:border-brand-solid checked:bg-brand-on-solid"
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-body font-medium text-fg-primary">{definition.name}</span>
                      {definition.description && (
                        <span className="text-small text-fg-secondary">{definition.description}</span>
                      )}
                      <span className="break-words text-caption text-fg-tertiary">key {definition.key}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          ))}
          {others.length > 0 && groups.length > 0 && (
            <p className="text-caption text-fg-secondary">{withoutRunTypes(others.map(({ agent }) => agent.name))}</p>
          )}
          {runTypes.hasFailed && (
            <LoadFailed message="Some agents' run types couldn't load." onRetry={runTypes.retry} />
          )}
        </DialogScrollArea>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>{picked ? "Cancel" : "Close"}</Button>
          {picked && <Button type="submit">Continue</Button>}
        </DialogFooter>
      </form>
    </>
  );
}

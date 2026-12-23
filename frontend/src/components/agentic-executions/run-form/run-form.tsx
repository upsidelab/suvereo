import { useEffect, useLayoutEffect, useRef } from "react";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Form } from "@/components/ui/form.tsx";
import { DialogScrollArea } from "@/components/util/dialog-scroll-area.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { fieldLabel } from "@/lib/json-schema.ts";
import { joined } from "@/lib/text.ts";
import { FilesField } from "./files-field.tsx";
import { RunInputFields } from "./run-input-field.tsx";
import { useAcceptsFiles } from "./use-accepts-files.ts";
import { RunDraft, StartRunOptions, useStartRun } from "./use-start-run.ts";
import { lostKeys } from "./values.ts";

export interface RunFormProps extends StartRunOptions {
  hadFiles: boolean;
  /** Absent when there was nothing to pick from. */
  onBack?: (draft: RunDraft) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
}

export function RunForm({ hadFiles, onBack, onCancel, onPendingChange, ...options }: RunFormProps) {
  const { runType: { agent, definition }, draft, input } = options;
  const { form, formRef, submitRef, fields, start, error, isPending } = useStartRun(options);
  const { acceptsFiles, hasFailed, retry } = useAcceptsFiles(agent.id);
  const fieldsRef = useRef<HTMLDivElement>(null);
  const lost = input && !draft ? lostKeys(fields, input).map((path) => path.map((key) => fieldLabel(key)).join(" › ")) : [];

  useEffect(() => {
    (fieldsRef.current?.querySelector<HTMLElement>("input, textarea, button") ?? submitRef.current)?.focus();
  }, [submitRef]);

  // Before the next event, which could be Escape.
  useLayoutEffect(() => onPendingChange(isPending), [isPending, onPendingChange]);

  return (
    <Form {...form}>
      <DialogHeader>
        <DialogTitle>New run · {definition.name}</DialogTitle>
        <DialogDescription>On {agent.name}. {definition.description}</DialogDescription>
      </DialogHeader>
      <form ref={formRef} onSubmit={start} noValidate className="flex min-h-0 flex-col">
        <DialogScrollArea className="gap-4">
          {lost.length > 0 && (
            <Alert status="warning">
              {`${joined(lost, "and")} from the earlier run couldn't be filled in. This run type may have changed.`}
            </Alert>
          )}
          {fields.length > 0 ? (
            <div ref={fieldsRef}>
              <RunInputFields fields={fields} path="input" />
            </div>
          ) : (
            <p className="text-small text-fg-secondary">There is nothing to fill in for this run.</p>
          )}
          {acceptsFiles && <FilesField hadFiles={hadFiles} />}
          {hasFailed && <LoadFailed message="Couldn't check whether this agent takes files." onRetry={retry} />}
        </DialogScrollArea>
        {error && <Alert status="danger" className="mb-6">{error}</Alert>}
        <DialogFooter>
          {onBack ? (
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onBack(form.getValues() as RunDraft)}>
              Back
            </Button>
          ) : (
            <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>Cancel</Button>
          )}
          <Button ref={submitRef} type="submit" disabled={isPending}>
            {isPending && <Spinner />}
            Start run
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

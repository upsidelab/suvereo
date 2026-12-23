import { useLayoutEffect } from "react";
import { SettingInput } from "@/components/agent/type-settings/setting-input.tsx";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DialogFooter } from "@/components/ui/dialog.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { DialogScrollArea } from "@/components/util/dialog-scroll-area.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { AgentDetails } from "@/lib/types.ts";
import { AgentTypeField } from "./agent-type-field.tsx";
import { useAddAgent } from "./hooks/use-add-agent.ts";
import { AgentTypes } from "./hooks/use-agent-types.ts";

interface AddAgentFormProps {
  dataSetId: number;
  agentTypes: AgentTypes;
  onAdded: (agent: AgentDetails) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
}

export function AddAgentForm({ dataSetId, agentTypes, onAdded, onCancel, onPendingChange }: AddAgentFormProps) {
  const { form, formRef, submitRef, type, chooseType, boxes, submit, error, isPending, canSubmit } =
    useAddAgent({ dataSetId, types: agentTypes.types, onAdded });

  // Before the next event, which could be Escape.
  useLayoutEffect(() => {
    onPendingChange(isPending);
    return () => onPendingChange(false);
  }, [isPending, onPendingChange]);

  return (
    <Form {...form}>
      <form ref={formRef} onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <DialogScrollArea className="gap-4">
          <AgentTypeField agentTypes={agentTypes} value={type?.key ?? ""} onChange={chooseType} isLocked={isPending} />
          <FormField
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl><Input autoComplete="off" readOnly={isPending} {...field} /></FormControl>
                <FormMessage className="break-words" />
              </FormItem>
            )}
          />
          {type && boxes.length > 0 && (
            <section aria-label={`Required by ${type.name}`} className="flex flex-col gap-4 border-t border-line-hairline pt-4">
              <h3 className="break-words text-small text-fg-tertiary">Required by {type.name}</h3>
              {boxes.map(({ key, title, fields }) => (
                <div key={`${type.key}/${key}`} role={title && "group"} aria-label={title} className="flex flex-col gap-4">
                  {title && <h4 className="break-words text-body font-medium text-fg-primary">{title}</h4>}
                  {fields.map((field) => (
                    <SettingInput key={field.name} field={field} isRequirementShown={false} isLocked={isPending} />
                  ))}
                </div>
              ))}
            </section>
          )}
        </DialogScrollArea>
        {error && <Alert status="danger" className="mb-6 break-words">{error}</Alert>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>Cancel</Button>
          <Button ref={submitRef} type="submit" disabled={!canSubmit}>
            {isPending && <Spinner />}
            Add agent
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

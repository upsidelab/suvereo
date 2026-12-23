import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { CheckboxField } from "@/components/util/checkbox-field.tsx";
import { GrowingTextarea } from "@/components/util/growing-textarea.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { AgentDetails } from "@/lib/types.ts";
import { agentPath } from "../agent-paths.ts";
import { ToolSources } from "../hooks/use-tool-sources.ts";
import { SettingsProblem } from "../settings-problem.ts";
import { SettingsProblemAlert } from "../settings-problem-alert.tsx";
import { SettingGroups } from "../type-settings/setting-groups.tsx";
import { SettingInput } from "../type-settings/setting-input.tsx";
import { ToolSourcesField } from "./tool-sources-field.tsx";
import { TypeSettingsSection } from "./type-settings-section.tsx";
import { UnsavedChangesDialog } from "./unsaved-changes-dialog.tsx";
import { useSettingsForm } from "./use-settings-form.ts";

interface SettingsFormProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
  toolSources: ToolSources;
  onSaved: (agent: AgentDetails) => void;
}

function FixButton({ problem, onFocusField }: { problem: SettingsProblem; onFocusField: (name: string) => void }) {
  if (problem.kind !== "fields") return null;
  const [first] = [...problem.missing, ...problem.wrong];
  return (
    <Button type="button" variant="outline" size="sm" className="max-w-full" onClick={() => onFocusField(first.name)}>
      <span className="truncate">{problem.missing.length > 0 ? "Fill in" : "Check"} {first.label}</span>
    </Button>
  );
}

export function SettingsForm({ agent, problem, toolSources, onSaved }: SettingsFormProps) {
  const navigate = useNavigate();
  const { form, formRef, groups, submit, error, hasChanges, isPending, canSave, focusField } =
    useSettingsForm({ agent, problem, reloadToolSources: toolSources.reload, onSaved });
  const hasToolSources = toolSources.hasFailed || toolSources.options.length > 0 || agent.tool_providing_integrations.length > 0;

  return (
    <Form {...form}>
      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        className="max-w-[640px] [&_:is(input,textarea,button)]:scroll-mb-12 [&_:is(input,textarea,button)]:scroll-mt-10"
      >
        <div className="flex flex-col gap-6">
          {problem && (
            <SettingsProblemAlert agent={agent} problem={problem} action={<FixButton problem={problem} onFocusField={focusField} />} />
          )}
          <FormField
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl><Input autoComplete="off" readOnly={isPending} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl><GrowingTextarea readOnly={isPending} className="min-h-20" {...field} /></FormControl>
                <FormDescription>Shown in the agents list and the agent picker.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {hasToolSources && (
            <ToolSourcesField name="toolSources" dataSetId={agent.dataset} toolSources={toolSources} isLocked={isPending} />
          )}
          <CheckboxField
            name="sandbox"
            label="Use sandbox"
            help={(
              <FormDescription>
                Lets the agent run code and create files in an isolated sandbox. The workspace needs one too.
              </FormDescription>
            )}
            disabled={isPending}
          />
          <TypeSettingsSection agent={agent} isEditable isEmpty={groups.length === 0}>
            <SettingGroups
              groups={groups}
              renderFields={(fields) => (
                <div className="flex flex-col gap-5">
                  {fields.map((field) => <SettingInput key={field.name} field={field} isLocked={isPending} />)}
                </div>
              )}
            />
          </TypeSettingsSection>
        </div>
        {/* Wider than the form, to cover the focus rings that pass under it. */}
        <div data-save-bar className="sticky bottom-0 z-10 -mx-1 mt-6 bg-surface-panel px-1">
          <div className="flex flex-col gap-3 border-t border-line-hairline py-4">
            {error && <Alert status="danger" className="break-words">{error}</Alert>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={isPending} onClick={() => navigate(agentPath(agent.dataset, agent.id))}>
                Cancel
              </Button>
              {/* Not `disabled`, which would lose the focus with every save. */}
              <Button
                type="submit"
                aria-disabled={!canSave}
                className="aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-primary"
              >
                {isPending && <Spinner />}
                Save
              </Button>
            </div>
          </div>
        </div>
      </form>
      <UnsavedChangesDialog hasChanges={hasChanges} isSaving={isPending} />
    </Form>
  );
}

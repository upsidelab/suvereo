import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { FieldValues, useForm } from "react-hook-form";
import { toast } from "sonner";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { reveal, useRevealInvalid } from "../hooks/use-reveal-invalid.ts";
import { SettingsProblem } from "../settings-problem.ts";
import { checkForm } from "../type-settings/check-form.ts";
import { readSaveProblems } from "../type-settings/save-problems.ts";
import { fieldsOf, SettingField, settingGroups } from "../type-settings/setting-fields.ts";
import { Leftover, problemsOf, SettingValues, startValues, storedProblemOf, toConfig } from "../type-settings/setting-values.ts";

const api = new ApiClient(authenticationProviderInstance);

interface GeneralValues {
  name: string;
  description: string;
  toolSources: number[];
  sandbox: boolean;
}

const inOrder = (ids: number[]) => [...ids].sort((a, b) => a - b);

const valuesOf = (agent: AgentDetails, fields: SettingField[]): GeneralValues & FieldValues => ({
  name: agent.name,
  description: agent.description ?? "",
  toolSources: inOrder(agent.tool_providing_integrations),
  sandbox: agent.sandbox_enabled,
  ...startValues(fields),
});

interface SettingsFormOptions {
  agent: AgentDetails;
  problem: SettingsProblem | null;
  reloadToolSources: () => void;
  onSaved: (agent: AgentDetails) => void;
}

/** The form for the settings of an agent, those of its type included. */
export function useSettingsForm({ agent, problem, reloadToolSources, onSaved }: SettingsFormOptions) {
  const { putAgent } = useApplicationContext()!;
  const formRef = useRef<HTMLFormElement>(null);
  const groups = useMemo(() => settingGroups(agent.config_schema, agent.config), [agent]);
  const fields = useMemo(() => fieldsOf(groups), [groups]);

  const form = useForm<GeneralValues & FieldValues>({
    shouldFocusError: false,
    defaultValues: valuesOf(agent, fields),
    resolver: checkForm(fields),
  });
  const { reset, setError, clearErrors, watch } = form;
  const { errors, isDirty, isSubmitting, isSubmitSuccessful } = form.formState;
  const [refused, setRefused] = useState<Leftover[]>([]);
  useRevealInvalid(formRef, form.formState);

  // Also after a save, which brings what the server made of the settings.
  useEffect(() => {
    reset(valuesOf(agent, fields));
    fields.forEach((field) => {
      const message = storedProblemOf(field);
      if (message) setError(field.name, { message });
    });
  }, [agent, fields, reset, setError]);

  useEffect(() => {
    const { unsubscribe } = watch((_, { name }) => name && clearErrors(name));
    return unsubscribe;
  }, [watch, clearErrors]);

  const save = form.handleSubmit(async (values) => {
    try {
      const { config, config_schema, id, agent_type, dataset } = agent;
      const updated = await api.agents().updateAgent(id, {
        name: values.name,
        description: values.description,
        agent_type,
        dataset,
        config: toConfig(fields, values as SettingValues, { schema: config_schema, config, refused }),
        sandbox_enabled: values.sandbox,
        // One that isn't available anymore would be refused, although nobody touched it.
        ...(form.getFieldState("toolSources").isDirty && { tool_providing_integrations: values.toolSources }),
      });
      toast.success(`${updated.name} saved`);
      putAgent(updated);
      onSaved(updated);
    } catch (error) {
      const problems = readSaveProblems(error, {
        settings: fields,
        stored: agent.config,
        names: { name: "name", description: "description", tool_providing_integrations: "toolSources" },
        failure: "The settings couldn't be saved.",
      });
      problems.fields.forEach(({ name, message }) => {
        const isLostSource = name === "toolSources" && message.includes("Invalid pk");
        setError(name, { message: isLostSource ? "One of these is no longer available. Untick it, then save." : message });
        if (isLostSource) reloadToolSources();
      });
      setRefused((before) => [...before, ...problems.leftovers]);
      if (problems.message) setError("root", { message: problems.message });
    }
  });

  /** Settings the server refuses can be saved as they are when the form can bring them up to date. */
  const isStoredBroken = problem !== null && problemsOf(fields, startValues(fields)).length === 0;
  const canSave = !isSubmitting && (isDirty || isStoredBroken);

  return {
    form,
    formRef,
    groups,
    submit: (event: FormEvent) => {
      event.preventDefault();
      if (canSave) void save(event);
    },
    error: errors.root?.message,
    // Between the save and the reset that follows it, the form still counts as changed.
    hasChanges: isDirty && !isSubmitSuccessful,
    isPending: isSubmitting,
    canSave,
    focusField: (name: string) => {
      form.setFocus(name);
      reveal(document.activeElement);
    },
  };
}

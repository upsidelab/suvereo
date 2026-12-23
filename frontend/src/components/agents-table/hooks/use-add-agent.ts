import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FieldValues, useForm } from "react-hook-form";
import { useRevealInvalid } from "@/components/agent/hooks/use-reveal-invalid.ts";
import { checkForm } from "@/components/agent/type-settings/check-form.ts";
import { readSaveProblems } from "@/components/agent/type-settings/save-problems.ts";
import { fieldsOf, needsValue, SettingBox, settingGroups } from "@/components/agent/type-settings/setting-fields.ts";
import { SettingValues, startValues, toConfig } from "@/components/agent/type-settings/setting-values.ts";
import { ApiClient } from "@/lib/api.ts";
import { AgentChoice } from "@/lib/api/agents.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgentDetails } from "@/lib/types.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";

const api = new ApiClient(authenticationProviderInstance);

/** The settings of a type that it can't do without, those of a tool together. */
const requiredBoxes = (type?: AgentChoice): SettingBox[] => (type ? settingGroups(type) : [])
  .flatMap(({ boxes }) => boxes)
  .map((box) => ({ ...box, fields: box.fields.filter(({ isRequired }) => isRequired) }))
  .filter(({ fields }) => fields.length > 0);

const fieldsIn = (boxes: SettingBox[]) => boxes.flatMap(({ fields }) => fields);

interface AddAgentOptions {
  dataSetId: number;
  types: AgentChoice[];
  onAdded: (agent: AgentDetails) => void;
}

/** The form for a new agent, with only the settings its type can't do without. */
export function useAddAgent({ dataSetId, types, onAdded }: AddAgentOptions) {
  const formRef = useRef<HTMLFormElement>(null);
  const onlyType = types.length === 1 ? types[0] : undefined;
  const [type, setType] = useState(onlyType);
  const boxes = useMemo(() => requiredBoxes(type), [type]);
  const fields = useMemo(() => fieldsIn(boxes), [boxes]);

  const form = useForm<FieldValues & { name: string }>({
    shouldFocusError: false,
    defaultValues: { name: type?.name ?? "", ...startValues(fields) },
    resolver: checkForm(fields),
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;
  const isPending = isSubmitting || isSubmitSuccessful;
  const submitRef = useReturnFocus(isPending);
  useRevealInvalid(formRef, form.formState);

  const { reset, getValues } = form;
  const changeType = useCallback((next: AgentChoice) => {
    const name = getValues("name");
    const isNameTyped = name !== (type?.name ?? "");
    reset({ name: isNameTyped ? name : next.name, ...startValues(fieldsIn(requiredBoxes(next))) });
    setType(next);
  }, [getValues, reset, type]);

  // The types can arrive while the dialog is open.
  useEffect(() => {
    if (!type && onlyType) changeType(onlyType);
  }, [type, onlyType, changeType]);

  const chooseType = (key: string) => {
    const next = types.find((option) => option.key === key);
    if (next) changeType(next);
  };

  const submit = form.handleSubmit(async (values) => {
    if (!type) return;
    try {
      const config = toConfig(fields, values as SettingValues);
      onAdded(await api.agents().createAgent({ name: values.name, agent_type: type.key, dataset: dataSetId, config }));
    } catch (error) {
      const problems = readSaveProblems(error, { settings: fieldsOf(settingGroups(type)), shown: fields, names: { name: "name" }, failure: "The agent couldn't be added." });
      problems.fields.forEach(({ name, message }) => form.setError(name, { message }));
      if (problems.message) form.setError("root", { message: problems.message });
    }
  });

  const values = form.watch();
  const isFilledIn = ["name", ...fields.filter(needsValue).map(({ name }) => name)].every((name) => values[name] !== undefined
    && (typeof values[name] !== "string" || values[name].trim() !== ""));

  return { form, formRef, submitRef, type, chooseType, boxes, submit, error: errors.root?.message, isPending, canSubmit: !!type && isFilledIn && !isPending };
}

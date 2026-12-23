import { useEffect, useMemo, useRef, useState } from "react";
import { FieldValues, useForm } from "react-hook-form";
import { JsonSchema } from "@/lib/json-schema.ts";
import { IntegrationType } from "@/lib/types.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";
import { Config, configFields, defaultConfig } from "./config-fields.ts";
import { changesOf, ConfigValues, problemsOf, startValues, toConfig } from "./config-values.ts";
import { readSaveProblems } from "./save-problems.ts";
import { secretProblems, withoutOldSignIn } from "./sign-in-settings.ts";

interface ConfigFormOptions {
  schema: JsonSchema;
  type?: IntegrationType;
  /** The settings of an integration that exists. */
  stored?: Config;
  /** Reads those settings again. */
  loadStored?: () => Promise<Config>;
  save: (config: Config) => Promise<void>;
  /** "The integration couldn't be added." */
  failure: string;
}

/** The form for the settings of an integration, made from the schema of its type. */
export function useConfigForm({ schema, type, stored, loadStored, save, failure }: ConfigFormOptions) {
  const formRef = useRef<HTMLFormElement>(null);
  const fields = useMemo(() => configFields(schema), [schema]);
  const addressField = type?.supports_oauth ? fields.find(({ key }) => key === type.oauth_field) : undefined;
  const [base, setBase] = useState<Config>(() => ({ ...defaultConfig(schema), ...stored }));
  const [filledIn, setFilledIn] = useState<Config>({});
  const config = { ...base, ...filledIn };
  const isFilledIn = Object.keys(filledIn).length > 0;
  const form = useForm<FieldValues>({
    shouldFocusError: false,
    defaultValues: startValues(fields, config),
    resolver: (values) => {
      const problems = [
        ...problemsOf(fields, values as ConfigValues),
        ...(addressField ? secretProblems(fields, values as ConfigValues, config, addressField) : []),
      ];
      return { values, errors: Object.fromEntries(problems.map(({ name, message }) => [name, { type: "check", message }])) };
    },
  });
  const { errors, isDirty, isSubmitting, isSubmitSuccessful, submitCount } = form.formState;
  const isPending = isSubmitting || isSubmitSuccessful;
  const submitRef = useReturnFocus(isPending);

  useEffect(() => {
    if (submitCount > 0 && !isSubmitting) {
      const input = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      input?.focus();
      // With the message under it.
      input?.closest("[data-settings] > *")?.scrollIntoView({ block: "nearest" });
    }
  }, [submitCount, isSubmitting]);

  const currentConfig = () => {
    const next = toConfig(fields, form.getValues() as ConfigValues, config);
    return addressField ? withoutOldSignIn(next, config, fields, addressField, schema) : next;
  };

  /** Takes over settings that came from elsewhere, such as the token of a sign-in. */
  const fillIn = (settings: Config, isStored: boolean) => {
    (isStored ? setBase : setFilledIn)((current) => ({ ...current, ...settings }));
    const filled = fields.filter(({ key }) => key in settings);
    Object.entries(startValues(filled, settings)).forEach(([name, value]) => {
      if (isStored) form.resetField(name, { defaultValue: value });
      else form.setValue(name, value, { shouldDirty: true });
      form.clearErrors(name);
    });
  };

  const submit = form.handleSubmit(async () => {
    try {
      const next = currentConfig();
      // The server takes the whole config, and it renews tokens on its own while this form is open.
      await save(loadStored ? { ...await loadStored(), ...changesOf(base, next, filledIn) } : next);
    } catch (error) {
      const problems = readSaveProblems(error, { fields, type, failure });
      problems.fields.forEach(({ name, message }) => form.setError(name, { message }));
      if (problems.message) form.setError("root", { message: problems.message });
    }
  });

  return {
    form,
    formRef,
    submitRef,
    fields,
    addressField,
    config,
    currentConfig,
    fillIn,
    submit,
    error: errors.root?.message,
    /** Holds settings that came from elsewhere and aren't saved. */
    isFilledIn,
    isChanged: isDirty || isFilledIn,
    isPending,
  };
}

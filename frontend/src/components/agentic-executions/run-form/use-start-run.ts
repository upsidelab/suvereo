import { useEffect, useMemo, useRef } from "react";
import { FieldValues, set, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";
import { runTitle } from "../runs.ts";
import { problemsOf } from "./checks.ts";
import { fieldsOf } from "./read-fields.ts";
import { RunType } from "./run-type-picker.tsx";
import { readStartProblems } from "./start-problems.ts";
import { FormValues, startValues, toInput } from "./values.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface RunDraft {
  input: FormValues;
  files: File[];
}

export interface StartRunOptions {
  runType: RunType;
  /** What the person typed before they went back to the list. */
  draft?: RunDraft;
  /** An earlier run's input. */
  input?: Record<string, unknown>;
  onStarted: () => void;
}

export function useStartRun({ runType: { agent, definition }, draft, input, onStarted }: StartRunOptions) {
  const { dataSetId } = useApplicationContext()!;
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const fields = useMemo(() => fieldsOf(definition.input_schema), [definition]);
  const form = useForm<FieldValues>({
    shouldFocusError: false,
    defaultValues: draft ?? { input: startValues(fields, input), files: [] },
    resolver: (values) => {
      const errors = {};
      problemsOf(fields, values.input).forEach(({ path, message }) => set(errors, `input.${path}`, { type: "check", message }));
      return { values, errors };
    },
  });
  const { errors, isSubmitting, isSubmitSuccessful, submitCount } = form.formState;
  const isPending = isSubmitting || isSubmitSuccessful;

  useEffect(() => {
    if (submitCount > 0 && !isSubmitting) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid] :is(input, textarea, button)')?.focus();
    }
  }, [submitCount, isSubmitting]);
  const submitRef = useReturnFocus(isPending);

  const start = form.handleSubmit(async (values) => {
    let run: AgenticExecutionDetail;
    try {
      run = await api.agenticExecutions().create(agent.id, {
        execution_key: definition.key,
        input: toInput(fields, values.input),
        files: values.files,
      });
    } catch (error) {
      const problems = readStartProblems(error, fields);
      problems.fields.forEach(({ path, message }) => form.setError(`input.${path}`, { message }));
      if (problems.message) form.setError("root", { message: problems.message });
      return;
    }
    toast.success(`${runTitle(run)} started`);
    const hasLeft = !formRef.current;
    if (hasLeft) return;
    onStarted();
    navigate(`/data-sets/${dataSetId}/agentic-executions/${run.id}`);
  });

  return { form, formRef, submitRef, fields, start, error: errors.root?.message, isPending };
}

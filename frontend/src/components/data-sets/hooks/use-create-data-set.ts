import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useRevalidator } from "react-router-dom";
import { toast } from "sonner";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { loadHomeOf } from "@/lib/start-page.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";
import { CreateDataSetFormSchema, createFormSchema, DEFAULT_VECTOR_SIZE } from "../data-set-form-schema.ts";
import { readSaveError } from "../save-error.ts";
import { useModelChoices } from "./use-model-choices.ts";

const api = new ApiClient(authenticationProviderInstance);

export function useCreateDataSet({ preconfigureAgents }: { preconfigureAgents: boolean }) {
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm<CreateDataSetFormSchema>({
    resolver: zodResolver(createFormSchema),
    shouldFocusError: false,
    defaultValues: {
      name: "",
      languageModelProvider: "",
      languageModel: "",
      embeddingProvider: "",
      embeddingModel: "",
      embeddingVectorSize: DEFAULT_VECTOR_SIZE,
      sandboxProvider: "",
      sandboxPersistWorkspace: false,
      preconfigureAgents,
    },
  });
  const models = useModelChoices(form);
  const { errors, isSubmitting, isSubmitSuccessful, submitCount } = form.formState;

  // The field with the error can be in a closed section or an earlier step, which open with the error.
  useEffect(() => {
    if (submitCount > 0 && !isSubmitting) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [submitCount, isSubmitting]);

  const isPending = isSubmitting || isSubmitSuccessful;
  const submitRef = useReturnFocus(isPending);

  const create = form.handleSubmit(async (values) => {
    let dataSetId: number;
    try {
      dataSetId = await api.dataSets().createDataSet(values, values.preconfigureAgents);
    } catch (error) {
      const { fields, message } = readSaveError(error, "The workspace couldn't be created. Try again.");
      fields.forEach(({ name, message }) => form.setError(name, { message }));
      if (message) {
        form.setError("root", { message });
      }
      return;
    }
    toast.success(`${values.name} created`);
    const home = await loadHomeOf(dataSetId);
    const hasLeft = !formRef.current;
    if (hasLeft) {
      revalidate();
    } else {
      navigate(home, { replace: true });
    }
  });

  return {
    form,
    formRef,
    submitRef,
    models,
    create,
    error: errors.root?.message,
    isPending,
  };
}

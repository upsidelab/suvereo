import { useEffect, useState } from "react";
import { UseFormReturn } from "react-hook-form";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { EmbeddingModelsConfig } from "@/lib/types.ts";
import { CreateDataSetFormSchema, DEFAULT_VECTOR_SIZE } from "../data-set-form-schema.ts";

const api = new ApiClient(authenticationProviderInstance);

const NO_EMBEDDING_MODELS: EmbeddingModelsConfig = { models: [], vectorSizeConstraints: {} };

const loadProviders = () => api.config().getAvailableProviders();
const loadLanguageModels = (provider: string) => api.config().getLanguageModelsForProvider(provider);
const loadEmbeddingModels = (provider: string) => api.config().getEmbeddingModelsForProvider(provider);

function useOptions<T>(key: string, load: (key: string) => Promise<T>, whenKeyless?: T) {
  const [result, setResult] = useState<{ key: string; options?: T } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) {
      return;
    }
    let isCurrent = true;
    load(key)
      .catch((error) => console.error(`Failed to load the options of ${key}:`, error))
      .then((options) => isCurrent && setResult({ key, options: options ?? undefined }));
    return () => {
      isCurrent = false;
    };
  }, [key, load, attempt]);

  const current = result?.key === key ? result : null;

  return {
    options: key ? current?.options : whenKeyless,
    hasFailed: current !== null && current.options === undefined,
    retry: () => {
      setResult(null);
      setAttempt((count) => count + 1);
    },
  };
}

/** Loads the providers and their models, and keeps an empty choice on the first one the server lists. */
export function useModelChoices({ watch, setValue, clearErrors }: UseFormReturn<CreateDataSetFormSchema>) {
  const [languageModelProvider, languageModel, embeddingProvider, embeddingModel] =
    watch(["languageModelProvider", "languageModel", "embeddingProvider", "embeddingModel"]);

  const providers = useOptions("all providers", loadProviders);
  const { languageModelProviders, embeddingProviders } = providers.options ?? {};
  // Without a provider there are no models to wait for.
  const languageModels = useOptions(
    languageModelProvider, loadLanguageModels, languageModelProviders?.length === 0 ? [] : undefined,
  );
  const embeddingModels = useOptions(
    embeddingProvider, loadEmbeddingModels, embeddingProviders?.length === 0 ? NO_EMBEDDING_MODELS : undefined,
  );
  const vectorSizes = embeddingModels.options?.vectorSizeConstraints[embeddingModel];

  const firstChoices = [
    ["languageModelProvider", languageModelProvider, languageModelProviders?.[0]],
    ["languageModel", languageModel, languageModels.options?.[0]],
    ["embeddingProvider", embeddingProvider, embeddingProviders?.[0]],
    ["embeddingModel", embeddingModel, embeddingModels.options?.models[0]],
  ] as const;

  useEffect(() => {
    for (const [name, value, first] of firstChoices) {
      if (!value && first) {
        setValue(name, first);
      }
    }
  });

  useEffect(() => {
    setValue("embeddingVectorSize", vectorSizes?.[0] ?? DEFAULT_VECTOR_SIZE);
  }, [embeddingModel, vectorSizes, setValue]);

  const chooseLanguageProvider = (provider: string) => {
    setValue("languageModelProvider", provider);
    setValue("languageModel", "");
    clearErrors(["languageModelProvider", "languageModel"]);
  };

  const chooseEmbeddingProvider = (provider: string) => {
    setValue("embeddingProvider", provider);
    setValue("embeddingModel", "");
    clearErrors(["embeddingProvider", "embeddingModel", "embeddingVectorSize"]);
  };

  return {
    providers,
    languageModels,
    embeddingModels,
    vectorSizes,
    chooseLanguageProvider,
    chooseEmbeddingProvider,
    isLoading: !providers.options
      || [languageModels, embeddingModels].some(({ options, hasFailed }) => !options && !hasFailed),
  };
}

export type ModelChoices = ReturnType<typeof useModelChoices>;

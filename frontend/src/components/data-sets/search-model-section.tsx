import { useFormContext } from "react-hook-form";
import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { cn } from "@/lib/utils.ts";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";
import { SummarySection } from "./form-section.tsx";
import { ModelChoices } from "./hooks/use-model-choices.ts";
import { LoadFailed } from "./load-failed.tsx";
import { ModelField, ProviderField, VectorSizeField } from "./model-fields.tsx";

export interface SearchModelSectionProps {
  models: ModelChoices;
  isInitiallyOpen?: boolean;
  /** Puts the three fields in one row where there is room. */
  isWide?: boolean;
}

export function SearchModelSection({ models, isInitiallyOpen, isWide }: SearchModelSectionProps) {
  const { watch } = useFormContext<CreateDataSetFormSchema>();
  const [provider, model, vectorSize] = watch(["embeddingProvider", "embeddingModel", "embeddingVectorSize"]);
  const { providers, embeddingModels, vectorSizes, chooseEmbeddingProvider } = models;

  return (
    <SummarySection
      title="Search (embedding) model"
      badge="Can't change later"
      value={model || (models.isLoading ? "Loading…" : "None available")}
      detail={provider ? `${provider} · ${vectorSize} dimensions` : "Finds passages in your content"}
      fields={["embeddingProvider", "embeddingModel", "embeddingVectorSize"]}
      hasFailed={embeddingModels.hasFailed}
      isInitiallyOpen={isInitiallyOpen}
      onReset={() => chooseEmbeddingProvider("")}
    >
      <div className="flex flex-col gap-4">
        <Alert role="note" status="warning">
          <TriangleAlertIcon />
          <AlertTitle>These can't change once the workspace exists</AlertTitle>
          <AlertDescription>
            Content is stored in this format. To use another one later, create a new workspace and import again.
          </AlertDescription>
        </Alert>
        <div className={cn("grid items-start gap-3", isWide && "lg:grid-cols-[132px_1fr_104px]")}>
          <ProviderField
            name="embeddingProvider"
            options={providers.options?.embeddingProviders}
            onChange={chooseEmbeddingProvider}
          />
          <ModelField
            name="embeddingModel"
            options={embeddingModels.options?.models}
            hasFailed={embeddingModels.hasFailed}
          />
          <VectorSizeField sizes={vectorSizes} />
        </div>
        {embeddingModels.hasFailed && (
          <LoadFailed message={`The models of ${provider} couldn't load.`} onRetry={embeddingModels.retry} />
        )}
      </div>
    </SummarySection>
  );
}

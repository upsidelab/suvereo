import { useFormContext } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Form } from "@/components/ui/form.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";
import { FormSection } from "./form-section.tsx";
import { useCreateDataSet } from "./hooks/use-create-data-set.ts";
import { ModelChoices } from "./hooks/use-model-choices.ts";
import { LoadFailed } from "./load-failed.tsx";
import { ModelField, ProviderField } from "./model-fields.tsx";
import { NameField } from "./name-field.tsx";
import { ReadyMadeAgents } from "./ready-made-agents.tsx";
import { SandboxFields } from "./sandbox-fields.tsx";
import { SearchModelSection } from "./search-model-section.tsx";

function LanguageModelSection({ models }: { models: ModelChoices }) {
  const provider = useFormContext<CreateDataSetFormSchema>().watch("languageModelProvider");
  const { providers, languageModels, chooseLanguageProvider } = models;

  return (
    <FormSection title="Language model">
      <div className="grid items-start gap-2 sm:grid-cols-[176px_1fr]">
        <ProviderField
          name="languageModelProvider"
          options={providers.options?.languageModelProviders}
          onChange={chooseLanguageProvider}
          isLabelHidden
        />
        <ModelField
          name="languageModel"
          options={languageModels.options}
          hasFailed={languageModels.hasFailed}
          isLabelHidden
        />
      </div>
      <p className="text-small text-fg-tertiary">Agents use it to write answers. You can change it later in Settings.</p>
      {languageModels.hasFailed && (
        <LoadFailed message={`The models of ${provider} couldn't load.`} onRetry={languageModels.retry} />
      )}
    </FormSection>
  );
}

export function CreateDataSetForm() {
  const navigate = useNavigate();
  const { form, formRef, submitRef, models, create, error, isPending } =
    useCreateDataSet({ preconfigureAgents: false });
  const { providers } = models;
  const sandboxProviders = providers.options?.sandboxProviders ?? [];

  return (
    <Form {...form}>
      <form ref={formRef} onSubmit={create} noValidate className="flex max-w-[560px] flex-col gap-6">
        <NameField />
        {providers.hasFailed ? (
          <LoadFailed message="The models couldn't load." onRetry={providers.retry} />
        ) : (
          <>
            <LanguageModelSection models={models} />
            <SearchModelSection models={models} isInitiallyOpen isWide />
            {sandboxProviders.length > 0 && (
              <FormSection title="Sandbox">
                <SandboxFields providers={sandboxProviders} label="Provider" isLabelHidden />
              </FormSection>
            )}
          </>
        )}
        <ReadyMadeAgents names={providers.options?.readyMadeAgents} />
        {error && <Alert status="danger">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate("/data-sets")} disabled={isPending}>
            Cancel
          </Button>
          <Button ref={submitRef} type="submit" disabled={isPending || models.isLoading}>
            {isPending && <Spinner />}
            Create workspace
          </Button>
        </div>
      </form>
    </Form>
  );
}

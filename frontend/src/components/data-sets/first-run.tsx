import { FormEvent, useEffect, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { ArrowRightIcon, ChevronLeftIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Form } from "@/components/ui/form.tsx";
import { AuthHeading } from "@/components/util/auth-layout.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { cn } from "@/lib/utils.ts";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";
import { SummarySection } from "./form-section.tsx";
import { useCreateDataSet } from "./hooks/use-create-data-set.ts";
import { ModelChoices } from "./hooks/use-model-choices.ts";
import { LoadFailed } from "./load-failed.tsx";
import { ModelField, ProviderField } from "./model-fields.tsx";
import { NameField } from "./name-field.tsx";
import { ReadyMadeAgents } from "./ready-made-agents.tsx";
import { SandboxFields } from "./sandbox-fields.tsx";
import { SearchModelSection } from "./search-model-section.tsx";

const STEPS = [1, 2];

function StepProgress({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-1">
        {STEPS.map((number) => (
          <span
            key={number}
            className={cn("h-1 w-4 rounded-full", number <= step ? "bg-brand-solid" : "bg-line-control")}
          />
        ))}
      </span>
      <span className="text-caption text-fg-tertiary">Step {step} of {STEPS.length}</span>
    </div>
  );
}

function LanguageModelSection({ models }: { models: ModelChoices }) {
  const { watch } = useFormContext<CreateDataSetFormSchema>();
  const [provider, model] = watch(["languageModelProvider", "languageModel"]);
  const { providers, languageModels, chooseLanguageProvider } = models;

  return (
    <SummarySection
      title="Language model"
      value={model || (models.isLoading ? "Loading…" : "None available")}
      detail={provider ? `${provider} · writes the answers` : "Writes the answers"}
      fields={["languageModelProvider", "languageModel"]}
      hasFailed={languageModels.hasFailed}
      onReset={() => chooseLanguageProvider("")}
    >
      <div className="flex flex-col gap-3">
        <ProviderField
          name="languageModelProvider"
          options={providers.options?.languageModelProviders}
          onChange={chooseLanguageProvider}
        />
        <ModelField name="languageModel" options={languageModels.options} hasFailed={languageModels.hasFailed} />
        {languageModels.hasFailed && (
          <LoadFailed message={`The models of ${provider} couldn't load.`} onRetry={languageModels.retry} />
        )}
      </div>
    </SummarySection>
  );
}

function SandboxSection({ providers }: { providers: string[] }) {
  const { watch, setValue, clearErrors } = useFormContext<CreateDataSetFormSchema>();

  const turnOff = () => {
    setValue("sandboxProvider", "");
    setValue("sandboxPersistWorkspace", false);
    clearErrors(["sandboxProvider", "sandboxPersistWorkspace"]);
  };

  return (
    <SummarySection
      title="Sandbox"
      value={watch("sandboxProvider") || "Off"}
      detail="Where agents run code"
      fields={["sandboxProvider", "sandboxPersistWorkspace"]}
      onReset={turnOff}
    >
      <SandboxFields providers={providers} label="Provider" />
    </SummarySection>
  );
}

function ModelsHeading() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  return <AuthHeading title="Choose the models" titleRef={titleRef} />;
}

export function FirstRun() {
  const [step, setStep] = useState(1);
  const { form, formRef, submitRef, models, create, error, isPending } =
    useCreateDataSet({ preconfigureAgents: true });
  const { providers } = models;
  const sandboxProviders = providers.options?.sandboxProviders ?? [];

  if (step === 2 && form.formState.errors.name) {
    setStep(1);
  }

  const continueToModels = async (event: FormEvent) => {
    event.preventDefault();
    if (await form.trigger("name", { shouldFocus: true })) {
      setStep(2);
    }
  };

  if (step === 1) {
    return (
      <Form {...form}>
        <form ref={formRef} onSubmit={continueToModels} noValidate className="flex flex-col gap-7">
          <StepProgress step={1} />
          <AuthHeading title="Name your workspace">
            <p>
              A workspace holds your content, agents and integrations, and decides who can see them. It can be your
              whole company, or one brand or team. You can add more later.
            </p>
          </AuthHeading>
          <NameField autoFocus />
          <Button type="submit" className="self-end">
            Continue
            <ArrowRightIcon className="text-icon" />
          </Button>
        </form>
      </Form>
    );
  }

  return (
    <Form {...form}>
      <form ref={formRef} onSubmit={create} noValidate className="flex flex-col gap-6">
        <StepProgress step={2} />
        <ModelsHeading />
        {providers.hasFailed ? (
          <LoadFailed message="The models couldn't load." onRetry={providers.retry} />
        ) : (
          <>
            <LanguageModelSection models={models} />
            <SearchModelSection models={models} />
            {sandboxProviders.length > 0 && <SandboxSection providers={sandboxProviders} />}
          </>
        )}
        <ReadyMadeAgents names={providers.options?.readyMadeAgents} />
        {error && <Alert status="danger">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setStep(1)} disabled={isPending}>
            <ChevronLeftIcon />
            Back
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

import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { plural } from "@/lib/text.ts";
import { readableToolName } from "@/lib/tool-name.ts";
import { isRunning, type Step, type Turn } from "./turns.ts";

function StepText({ toolName, words }: Step) {
  return (
    <div className="min-w-0">
      {toolName && <p className="font-medium text-fg-secondary">{readableToolName(toolName)}</p>}
      {words && <p className="whitespace-pre-line text-fg-tertiary">{words}</p>}
    </div>
  );
}

export function TurnSteps({ turn }: { turn: Turn }) {
  const { steps } = turn;
  if (steps.length === 0) return null;

  if (isRunning(turn)) {
    // The words stay until newer ones come, so the line keeps its height.
    const words = steps.reduce((latest, step) => step.words || latest, "");
    return (
      <div className="flex gap-2 px-3 text-small">
        <Spinner className="mt-0.5 size-4 shrink-0 text-brand-solid" />
        <StepText toolName={steps[steps.length - 1].toolName} words={words} />
      </div>
    );
  }

  return (
    <Collapsible className="px-3 text-small">
      <CollapsibleTrigger className="group flex items-center gap-2 rounded-control text-fg-secondary focus-ring">
        <CheckIcon className="size-4 text-status-success-text" />
        {plural(steps.length, "step")}
        <ChevronRightIcon className="size-4 text-icon group-data-[state=open]:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="mt-2 space-y-2 pl-6">
          {steps.map((step, index) => <li key={index}><StepText {...step} /></li>)}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}

import { useId } from "react";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { SegmentedProgress } from "@/components/util/segmented-progress.tsx";
import { Agent, DataSet } from "@/lib/types.ts";
import { Step, stepOf, StepStates } from "./steps.ts";

const STEPS_IN_WORDS = ["", "One step", "Two steps", "Three steps"];

function StepRow({ step: { icon: Icon, title, description, action, path }, isNext }: { step: Step; isNext: boolean }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 max-sm:flex-wrap">
      <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:basis-full max-sm:items-start">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-card bg-surface-tray text-icon">
          <Icon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5 break-words">
          <span className="text-body font-medium text-fg-primary">{title}</span>
          <span className="text-small text-fg-secondary">{description}</span>
        </div>
      </div>
      <Button asChild size="sm" variant={isNext ? "default" : "outline"} className="max-sm:ml-[52px]">
        <Link to={path}>{action}</Link>
      </Button>
    </li>
  );
}

interface GetStartedCardProps {
  dataSet: DataSet;
  /** Those that work. */
  agents: Agent[];
  steps: StepStates;
  onHide: () => void;
}

/** What is left to do before a new workspace is of use to its people. */
export function GetStartedCard({ dataSet, agents, steps, onHide }: GetStartedCardProps) {
  const titleId = useId();
  const left = steps.filter(([, isDone]) => !isDone).map(([key]) => stepOf(key, dataSet, agents));
  const done = steps.filter(([, isDone]) => isDone).map(([key]) => stepOf(key, dataSet, agents));
  const isNew = done.length === 0;
  const readyAgents = agents.length === 1 ? `${agents[0].name} is set up.` : `${agents.length} agents are set up.`;

  return (
    <section aria-labelledby={titleId} className="overflow-hidden rounded-tray bg-surface-tray">
      <div className="flex items-center gap-x-6 gap-y-3 bg-brand-subtle px-5 pb-4 pt-[18px] max-sm:flex-wrap">
        <div className="flex min-w-0 flex-1 flex-col gap-1 break-words max-sm:basis-full">
          <h2 id={titleId} className="text-lead font-semibold text-fg-primary">
            {isNew ? `${dataSet.name} is ready` : "Get started"}
          </h2>
          <p className="text-small text-fg-secondary">
            {isNew ? `${readyAgents} ${STEPS_IN_WORDS[left.length]} to get going.` : `${STEPS_IN_WORDS[left.length]} left.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 max-sm:flex-1 max-sm:items-start">
          <SegmentedProgress done={done.length} steps={steps.length} />
          <span className="text-caption text-fg-secondary">{done.length} of {steps.length} done</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onHide} className="hover:bg-brand-track">
          Hide<span className="sr-only"> these steps</span>
        </Button>
      </div>
      <div className="flex flex-col gap-2.5 px-2 pb-3 pt-2">
        <ol className="rounded-card border border-line-hairline bg-surface-panel py-1">
          {left.map((step, index) => <StepRow key={step.title} step={step} isNext={index === 0} />)}
        </ol>
        {done.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 px-3 text-caption text-fg-tertiary">
            {done.map(({ doneTitle }) => (
              <li key={doneTitle} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-3.5 text-icon" />{doneTitle}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { plural } from "@/lib/text.ts";
import { readableToolName } from "@/lib/tool-name.ts";
import { describeProgress } from "./answer-status.ts";
import type { ConnectionState } from "./chat-connection.ts";
import { isRunning, type Step, type Turn } from "./turns.ts";

function RunningStep({ label, words }: { label: string; words: string }) {
  return (
    <div className="text-small">
      <p className="flex min-h-7 items-center gap-2 font-medium text-fg-selected">
        <span className="size-[13px] shrink-0 animate-spin rounded-full border-[1.5px] border-brand-track border-t-brand-solid" />
        {label}
      </p>
      {words && <p className="whitespace-pre-line break-words pl-[21px] text-fg-tertiary">{words}</p>}
    </div>
  );
}

function FinishedStep({ toolName, words }: Step) {
  return (
    <li className="flex gap-2">
      <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-status-success-subtle text-status-success-text">
        <CheckIcon className="size-2.5" />
      </span>
      <div className="min-w-0 break-words">
        {toolName && <p className="font-medium text-fg-secondary">{readableToolName(toolName)}</p>}
        {words && <p className="whitespace-pre-line text-fg-tertiary">{words}</p>}
      </div>
    </li>
  );
}

export interface TurnStepsProps {
  turn: Turn;
  connection: ConnectionState;
}

/** What the agent is doing. It folds once, when the turn is over, so the page doesn't jump at every step. */
export function TurnSteps({ turn, connection }: TurnStepsProps) {
  const { steps, answer, progress } = turn;

  if (isRunning(turn) && connection !== "lost") {
    const isAnswerAlone = steps.length === 0 && answer !== "" && !progress?.isCut;
    if (isAnswerAlone && connection === "ok") return null;
    // The words stay until newer ones come, so the line keeps its height.
    const words = steps.reduce((latest, step) => step.words || latest, "");
    return <RunningStep label={describeProgress(turn, connection)} words={words} />;
  }

  if (steps.length === 0) return null;

  return (
    <Collapsible className="text-small">
      <CollapsibleTrigger className="group flex h-7 items-center gap-2 rounded-nav font-medium text-fg-tertiary transition-colors duration-fast focus-ring hover:text-fg-secondary data-[state=open]:bg-surface-tray data-[state=open]:pl-2 data-[state=open]:pr-2.5">
        <CheckIcon className="size-[13px] text-status-success-text" />
        {plural(steps.length, "step")}
        <ChevronRightIcon className="size-[13px] text-icon group-data-[state=open]:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="space-y-2 pl-3.5 pt-2">
          {steps.map((step, index) => <FinishedStep key={index} {...step} />)}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}

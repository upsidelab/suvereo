import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { readableToolName } from "@/lib/tool-name.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";
import { failureOf, statusOf } from "./runs.ts";

function StepRow({ title, detail }: { title: ReactNode; detail?: string | null }) {
  return (
    <TableRow className="[&:hover>td]:bg-transparent">
      <TableCell>
        <p className="text-body font-medium">{title}</p>
        {detail && <p className="mt-0.5 whitespace-pre-line text-fg-tertiary">{detail}</p>}
      </TableCell>
    </TableRow>
  );
}

const NOT_YET: [title: string, detail: string] = ["No steps yet", "Steps appear after the agent's first answer"];

const NO_STEPS: Record<AgenticExecutionDetail["status"], [title: string, detail: string] | null> = {
  pending: NOT_YET,
  in_progress: NOT_YET,
  finished: ["No steps", "The agent answered without using a tool"],
  failed: null,
};

export interface RunStepsProps {
  run: AgenticExecutionDetail;
  /** Undefined when there is nothing to read, or the person may not read it. */
  conversationPath?: string;
}

export function RunSteps({ run, conversationPath }: RunStepsProps) {
  const noSteps = run.steps.length === 0 ? NO_STEPS[run.status] : null;
  return (
    <PageSection
      title="Steps"
      action={conversationPath && (
        <Button asChild variant="link" size="sm" className="-mr-3">
          <Link to={conversationPath}>
            Open as conversation
            <ArrowRightIcon />
          </Link>
        </Button>
      )}
    >
      <Table className="table-fixed [overflow-wrap:anywhere]">
        <TableHeader>
          <TableRow><TableHead>Step</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {run.steps.map((step, index) => (
            <StepRow key={index} title={readableToolName(step.tool_name)} detail={step.text} />
          ))}
          {noSteps && <StepRow title={noSteps[0]} detail={noSteps[1]} />}
          {run.status === "failed" && (
            <StepRow
              title={failureOf(run)?.isStoppedByAgent ? statusOf(run).label : "Run failed"}
              detail={run.failure_code}
            />
          )}
        </TableBody>
      </Table>
    </PageSection>
  );
}

import { ChevronRightIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { CopyButton } from "@/components/util/copy-button.tsx";
import { hasLossyNumber, isLossy } from "@/lib/json-schema.ts";
import { DOCS_URL } from "@/lib/links.ts";
import { AgenticExecutionDetail } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";
import { CODE_TEXT } from "./code-text.ts";

function requestFor({ agent, execution_key, input }: AgenticExecutionDetail): string {
  const url = new URL(`${import.meta.env.VITE_API_BASE}/api/agents/${agent}/agentic-executions/`, window.location.origin);
  return [
    `POST ${url}`,
    "Content-Type: application/json",
    "Authorization: Token <API_TOKEN>",
    "",
    JSON.stringify({ execution_key, input }, (_, value) => (isLossy(value) ? "<LONG_NUMBER>" : value), 2),
  ].join("\n");
}

export function RunApiRequest({ run }: { run: AgenticExecutionDetail }) {
  return (
    <Collapsible className="rounded-control border border-line-control">
      <div className="flex items-center gap-2 pr-3.5">
        <CollapsibleTrigger className="group flex min-w-0 flex-1 items-center gap-3 rounded-control p-4 text-left focus-ring">
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-icon transition-transform duration-fast group-data-[state=open]:rotate-90"
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body font-medium text-fg-primary">API request</span>
            <span className="text-small text-fg-secondary">
              Start a run with this input from your own system, with a service account's API key.
            </span>
          </span>
        </CollapsibleTrigger>
        <CopyButton label="Copy API request" getText={() => requestFor(run)} />
      </div>
      <CollapsibleContent className="space-y-3 px-4 pb-4">
        <pre
          tabIndex={0}
          aria-label="API request"
          className={cn(
            CODE_TEXT,
            "max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-nav bg-surface-tray p-3.5 text-fg-primary focus-ring",
          )}
        >
          {requestFor(run)}
        </pre>
        <p className="text-small text-fg-secondary">
          Replace {"<API_TOKEN>"} with the key.
          {hasLossyNumber(run.input) && ' Replace "<LONG_NUMBER>" with the number itself, which is too long to show exactly here.'}
          {run.files.length > 0 && " The files of this run aren't in the request; the guide shows how to send them."}{" "}
          <a
            href={`${DOCS_URL}/connect/agentic-execution-via-api`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xs text-fg-link underline-offset-4 hover:underline focus-ring"
          >
            How to start a run from the API
          </a>
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}

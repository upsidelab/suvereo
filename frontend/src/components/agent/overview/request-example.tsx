import { useId, useState } from "react";
import { apiRequest } from "@/components/agentic-executions/api-request.ts";
import { CODE_TEXT } from "@/components/agentic-executions/code-text.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { CopyButton } from "@/components/util/copy-button.tsx";
import { ExecutionDefinition } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";
import { exampleInput } from "./example-input.ts";

interface RequestExampleProps {
  agentId: number;
  definitions: ExecutionDefinition[];
}

export function RequestExample({ agentId, definitions }: RequestExampleProps) {
  const [chosenKey, setChosenKey] = useState(definitions[0].key);
  const labelId = useId();
  const { key, name, input_schema } = definitions.find((definition) => definition.key === chosenKey) ?? definitions[0];
  const request = apiRequest({ agent: agentId, execution_key: key, input: exampleInput(input_schema) });

  return (
    <div className="rounded-control bg-surface-tray">
      <div className="flex min-h-11 items-center gap-2 border-b border-line-hairline py-1.5 pl-3.5 pr-1.5 text-small">
        <span id={labelId} className="shrink-0 text-fg-tertiary">Definition</span>
        {definitions.length === 1 ? <span className="min-w-0 truncate text-fg-primary">{name}</span> : (
          <Select value={key} onValueChange={setChosenKey}>
            <SelectTrigger aria-labelledby={labelId} className="h-8 w-[200px] min-w-0"><SelectValue /></SelectTrigger>
            <SelectContent>
              {definitions.map((definition) => <SelectItem key={definition.key} value={definition.key}>{definition.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <CopyButton label="Copy request" getText={() => request} className="ml-auto" />
      </div>
      <pre
        tabIndex={0}
        aria-label="Example request"
        className={cn(CODE_TEXT, "max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-b-control px-3.5 pb-3 pt-2.5 text-fg-primary focus-ring")}
      >
        {request}
      </pre>
    </div>
  );
}

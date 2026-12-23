import { ExternalLinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { AgentDetails, ExecutionDefinition } from "@/lib/types.ts";
import { describeInput } from "./describe-input.ts";
import { RequestExample } from "./request-example.tsx";

function DefinitionRow({ definition: { key, name, description, input_schema } }: { definition: ExecutionDefinition }) {
  const fields = describeInput(input_schema);
  const input = fields
    ? <span className="block font-mono [overflow-wrap:anywhere]">{fields}</span>
    : <span className="text-fg-tertiary">None</span>;
  return (
    <TableRow className="[&:hover>td]:bg-transparent">
      <TableCell className="max-w-0 align-top">
        <div className="flex flex-col gap-0.5 break-words">
          <span className="text-body font-medium">{name}</span>
          {description && <span className="text-fg-tertiary">{description}</span>}
          <span className="mt-2 font-mono [overflow-wrap:anywhere] lg:hidden">{key}</span>
          <div className="text-fg-secondary lg:hidden">{input}</div>
        </div>
      </TableCell>
      <TableCell className="align-top font-mono [overflow-wrap:anywhere] max-lg:hidden">{key}</TableCell>
      <TableCell className="align-top max-lg:hidden">{input}</TableCell>
    </TableRow>
  );
}

interface StartFromApiProps {
  agent: AgentDetails;
  definitions: ExecutionDefinition[];
}

/** How other systems start this agent. */
export function StartFromApi({ agent: { id, name }, definitions }: StartFromApiProps) {
  const isSingle = definitions.length === 1;
  return (
    <PageSection
      title="Start from the API"
      description={`Other systems start ${name} with a POST to the address below, signed with a service account's API key. ${isSingle
        ? "They send its execution key and the input."
        : "Choose a definition to see its request."}`}
      action={(
        <Button asChild variant="link" size="sm" className="-mr-3">
          <a href={`${import.meta.env.VITE_API_BASE}/api/docs/`} target="_blank" rel="noreferrer">
            API docs<ExternalLinkIcon aria-hidden="true" />
          </a>
        </Button>
      )}
    >
      <div className="flex flex-col gap-3">
        <Table aria-label="Execution definitions">
          <TableHeader>
            <TableRow>
              <TableHead className="w-full lg:w-[36%]">Execution definition</TableHead>
              <TableHead className="max-lg:hidden lg:w-[20%]">Key</TableHead>
              <TableHead className="max-lg:hidden">Input fields</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{definitions.map((definition) => <DefinitionRow key={definition.key} definition={definition} />)}</TableBody>
        </Table>
        <RequestExample agentId={id} definitions={definitions} />
      </div>
    </PageSection>
  );
}

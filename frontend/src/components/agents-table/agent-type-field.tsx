import { useId } from "react";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { DOCS_URL } from "@/lib/links.ts";
import { AgentTypes } from "./hooks/use-agent-types.ts";

function placeholderOf({ isLoading, hasFailed, types }: AgentTypes): string {
  if (isLoading) return "Loading types…";
  return hasFailed || types.length > 0 ? "Choose a type" : "No types installed";
}

interface AgentTypeFieldProps {
  agentTypes: AgentTypes;
  value: string;
  onChange: (key: string) => void;
  isLocked: boolean;
}

export function AgentTypeField({ agentTypes, value, onChange, isLocked }: AgentTypeFieldProps) {
  const id = useId();
  const { types, isLoading, isRetrying, hasFailed, retry } = agentTypes;
  const isEmpty = !isLoading && !hasFailed && types.length === 0;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Type</Label>
      <Select value={value} onValueChange={onChange} disabled={isLocked || types.length === 0}>
        <SelectTrigger id={id} aria-describedby={isEmpty ? `${id}-help` : undefined}><SelectValue placeholder={placeholderOf(agentTypes)} /></SelectTrigger>
        <SelectContent>
          {types.map(({ key, name }) => <SelectItem key={key} value={key}>{name}</SelectItem>)}
        </SelectContent>
      </Select>
      {hasFailed && <LoadFailed message="The types didn't load." onRetry={retry} isRetrying={isRetrying} />}
      {isEmpty && (
        <p id={`${id}-help`} className="text-small text-fg-tertiary">
          Types come from agent plugins, and none is installed on this server.{" "}
          <a href={`${DOCS_URL}/agents/agent-classes`} target="_blank" rel="noreferrer" className="rounded-xs text-fg-link underline-offset-4 focus-ring hover:underline">
            How to add one
          </a>
        </p>
      )}
    </div>
  );
}

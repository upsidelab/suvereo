import { useId } from "react";
import { Link } from "react-router-dom";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { FormField, FormMessage } from "@/components/ui/form.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { ToolSources } from "../hooks/use-tool-sources.ts";
import { listToolSources } from "./list-tool-sources.ts";

interface ToolSourcesFieldProps {
  name: string;
  dataSetId: number;
  toolSources: ToolSources;
  isLocked: boolean;
}

/** Which integrations may give the agent tools. */
export function ToolSourcesField({ name, dataSetId, toolSources, isLocked }: ToolSourcesFieldProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const id = useId();

  return (
    <FormField
      name={name}
      render={({ field: { value, onChange, ref }, fieldState: { error } }) => {
        const selected = value as number[];
        const toggle = (source: number, isOn: boolean) =>
          onChange((isOn ? [...selected, source] : selected.filter((other) => other !== source)).sort((a, b) => a - b));

        return (
          <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
            <h2 id={id} className="text-body font-medium text-fg-primary">Tool sources</h2>
            <p className="text-small text-fg-secondary">Integrations whose tools this agent may call.</p>
            {toolSources.hasFailed ? (
              <LoadFailed
                message={`The tool sources didn't load.${selected.length > 0 ? " What this agent uses stays as it is." : ""}`}
                onRetry={toolSources.reload}
                isRetrying={toolSources.isRetrying}
              />
            ) : listToolSources(toolSources, selected).map((source, index) => (
              <label key={source.id} className="flex items-start gap-2 text-small text-fg-primary">
                <Checkbox
                  ref={index === 0 ? ref : undefined}
                  checked={selected.includes(source.id)}
                  onCheckedChange={(checked) => toggle(source.id, checked === true)}
                  disabled={isLocked}
                  aria-invalid={!!error && !source.isAvailable}
                  className="mt-px"
                />
                <span className="min-w-0 break-words">{source.name}</span>
              </label>
            ))}
            {error && <FormMessage>{error.message}</FormMessage>}
            {hasDataSetPermission(PERMISSIONS.INTEGRATION.VIEW, dataSetId) && (
              <Link
                to={`/data-sets/${dataSetId}/integrations?tab=tools`}
                className="mt-1 self-start rounded-xs text-small font-medium text-fg-link focus-ring hover:underline"
              >
                Manage tool integrations
              </Link>
            )}
          </div>
        );
      }}
    />
  );
}

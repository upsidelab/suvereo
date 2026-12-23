import { Skeleton } from "@/components/ui/skeleton.tsx";
import { AgentDetails } from "@/lib/types.ts";
import { useAgentPermissions } from "../hooks/use-agent-permissions.ts";
import { useToolSources } from "../hooks/use-tool-sources.ts";
import { SettingsProblem } from "../settings-problem.ts";
import { ReadOnlySettings } from "./read-only-settings.tsx";
import { SettingsForm } from "./settings-form.tsx";

export interface AgentSettingsProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
  onSaved: (agent: AgentDetails) => void;
}

export function AgentSettings({ agent, problem, onSaved }: AgentSettingsProps) {
  const { canChange } = useAgentPermissions(agent.dataset);
  const toolSources = useToolSources(agent.dataset);

  if (toolSources.isLoading) {
    return (
      <div role="status" aria-label="Loading the settings" className="flex max-w-[640px] flex-col gap-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-28" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  // The server can't save an agent whose type it doesn't have.
  if (!canChange || problem?.kind === "plugin-missing") {
    return <ReadOnlySettings agent={agent} problem={problem} toolSources={toolSources} isLocked={!canChange} />;
  }
  return <SettingsForm agent={agent} problem={problem} toolSources={toolSources} onSaved={onSaved} />;
}

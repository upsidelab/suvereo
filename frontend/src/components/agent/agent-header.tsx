import { useState } from "react";
import { CopyButton } from "@/components/util/copy-button.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { formatDate } from "@/lib/time.ts";
import { AgentDetails } from "@/lib/types.ts";
import { AgentMenu } from "./agent-menu.tsx";
import { agentSettingsPath } from "./agent-paths.ts";
import { DeleteAgentDialog } from "./delete-agent-dialog.tsx";
import { useAgentPermissions } from "./hooks/use-agent-permissions.ts";
import { OpenChatButton } from "./open-chat-button.tsx";
import { SettingsProblem } from "./settings-problem.ts";

function AgentFacts({ agent: { id, agent_type, agent_type_name, created_at } }: { agent: AgentDetails }) {
  // Hidden where the line wraps, which would leave one hanging at its end.
  const separator = <span aria-hidden="true" className="max-lg:hidden">·</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small text-fg-tertiary">
      <span className="min-w-0 break-words">Type · <span className="text-fg-primary">{agent_type_name || agent_type}</span></span>
      {separator}
      <span className="flex items-center gap-1">
        Agent ID <span className="text-fg-primary">{id}</span>
        <CopyButton label="Copy agent ID" getText={() => String(id)} className="-mx-1 size-6 [&_svg]:size-3.5" />
      </span>
      {separator}
      <span>Added {formatDate(created_at)}</span>
    </div>
  );
}

function chatObstacle(problem: SettingsProblem | null, canChange: boolean): string | null {
  if (!problem) return null;
  if (problem.kind === "plugin-missing") return "Its plugin isn't installed";
  return canChange ? "Fix its settings first" : "Its settings are no longer valid";
}

interface AgentHeaderProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
  onDeleted: () => void;
}

export function AgentHeader({ agent, problem, onDeleted }: AgentHeaderProps) {
  const { id, name, description, dataset } = agent;
  const permissions = useAgentPermissions(dataset);
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <>
      <PageHeading title={name} description={description} details={<AgentFacts agent={agent} />} className="break-words max-sm:flex-col md:mb-5">
        {permissions.canConverse && (
          <OpenChatButton dataSetId={dataset} agentId={id} obstacle={chatObstacle(problem, permissions.canChange)} />
        )}
        <AgentMenu
          name={name}
          settingsPath={agentSettingsPath(dataset, id)}
          permissions={permissions}
          onDelete={() => setIsDeleting(true)}
        />
      </PageHeading>
      <DeleteAgentDialog agent={agent} isOpen={isDeleting} onOpenChange={setIsDeleting} onDeleted={onDeleted} />
    </>
  );
}

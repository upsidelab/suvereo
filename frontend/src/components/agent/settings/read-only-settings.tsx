import { ReactNode } from "react";
import { LockIcon } from "lucide-react";
import { CODE_TEXT } from "@/components/agentic-executions/code-text.ts";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { cn } from "@/lib/utils.ts";
import { ToolSources } from "../hooks/use-tool-sources.ts";
import { SettingsProblem } from "../settings-problem.ts";
import { SettingsProblemAlert } from "../settings-problem-alert.tsx";
import { isCode, SettingField, settingGroups } from "../type-settings/setting-fields.ts";
import { SettingGroups } from "../type-settings/setting-groups.tsx";
import { startValue } from "../type-settings/setting-values.ts";
import { listToolSources } from "./list-tool-sources.ts";
import { TypeSettingsSection } from "./type-settings-section.tsx";

const Unset = ({ children }: { children: string }) => <span className="text-fg-tertiary">{children}</span>;

const CodeValue = ({ children }: { children: string }) => (
  <pre className={cn("whitespace-pre-wrap rounded-nav bg-surface-tray p-3 text-fg-primary", CODE_TEXT)}>{children}</pre>
);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-b border-line-hairline py-3.5 text-body last:border-b-0 sm:grid-cols-[160px_1fr]">
      <dt className="min-w-0 break-words text-fg-secondary">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap break-words text-fg-primary">{children}</dd>
    </div>
  );
}

function SettingText({ field }: { field: SettingField }) {
  const value = startValue(field);
  if (value === null || field.stored === undefined || field.stored === null) return <Unset>Not set</Unset>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === "") return <Unset>Empty</Unset>;
  return isCode(field) ? <CodeValue>{value}</CodeValue> : value;
}

interface ReadOnlySettingsProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
  toolSources: ToolSources;
  /** The person can't change them. Otherwise nobody can, for the reason the problem gives. */
  isLocked: boolean;
}

export function ReadOnlySettings({ agent, problem, toolSources, isLocked }: ReadOnlySettingsProps) {
  const { dataSets } = useApplicationContext()!;
  const workspace = dataSets.find(({ id }) => id === agent.dataset)?.name;
  const { name, description, tool_providing_integrations: selected, sandbox_enabled, config, config_schema } = agent;
  const groups = settingGroups(config_schema, config);
  const isPluginMissing = problem?.kind === "plugin-missing";
  const sources = listToolSources(toolSources, selected).filter(({ id }) => selected.includes(id));

  return (
    <div className="flex max-w-[640px] flex-col gap-8">
      {problem && <SettingsProblemAlert agent={agent} problem={problem} />}
      {isLocked && (
        <p className="flex gap-2 text-small text-fg-secondary">
          <LockIcon aria-hidden="true" className="mt-px size-4 shrink-0 text-icon" />
          <span className="min-w-0 break-words">You can view these settings. To change them, ask someone who manages agents in {workspace}.</span>
        </p>
      )}
      <dl className="border-b border-line-hairline">
        <Row label="Name">{name}</Row>
        <Row label="Description">{description || <Unset>Empty</Unset>}</Row>
        {sources.length > 0 && (
          <Row label="Tool sources">
            {toolSources.hasFailed ? <Unset>Their names didn't load</Unset> : sources.map((source) => source.name).join("\n")}
          </Row>
        )}
        <Row label="Use sandbox">{sandbox_enabled ? "Yes" : "No"}</Row>
      </dl>
      <TypeSettingsSection agent={agent} isEmpty={groups.length === 0 && !isPluginMissing}>
        {isPluginMissing ? <CodeValue>{JSON.stringify(config, null, 2)}</CodeValue> : (
          <SettingGroups
            groups={groups}
            renderFields={(fields) => (
              <dl className="-my-3.5">{fields.map((field) => <Row key={field.name} label={field.label}><SettingText field={field} /></Row>)}</dl>
            )}
          />
        )}
      </TypeSettingsSection>
    </div>
  );
}

import { ReactNode } from "react";
import { AgentDetails } from "@/lib/types.ts";

interface TypeSettingsSectionProps {
  agent: AgentDetails;
  isEditable?: boolean;
  /** The type asks for nothing. */
  isEmpty: boolean;
  children: ReactNode;
}

/** What the plugin of the agent's type asks for, apart from what every agent has. */
export function TypeSettingsSection({ agent: { agent_type, agent_type_name }, isEditable = false, isEmpty, children }: TypeSettingsSectionProps) {
  const type = agent_type_name || agent_type;
  if (isEmpty) return <p className="break-words text-small text-fg-secondary">{type} has no settings of its own.</p>;

  return (
    <section aria-label="Type settings" className={isEditable ? "mt-2 border-t border-line-hairline pt-6" : undefined}>
      <h2 className="text-lead font-semibold text-fg-primary">Type settings</h2>
      <p className="mb-6 mt-1 break-words text-small text-fg-secondary">
        Defined by the {type} plugin.{isEditable && " The type was set when the agent was added."}
      </p>
      {children}
    </section>
  );
}

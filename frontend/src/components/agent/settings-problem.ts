import { isObject } from "@/lib/json-schema.ts";
import { joined } from "@/lib/text.ts";
import { AgentDetails } from "@/lib/types.ts";
import { fieldsOf, SettingField, settingGroups } from "./type-settings/setting-fields.ts";
import { isStoredValid } from "./type-settings/setting-values.ts";

/** Why an agent can't work with the settings it has. */
export type SettingsProblem =
  | { kind: "plugin-missing" }
  | { kind: "fields"; missing: SettingField[]; wrong: SettingField[] }
  | { kind: "lost-tools"; tools: string[] }
  /** The server doesn't accept them, and only it knows why. */
  | { kind: "unknown" };

/** `isRefused` is what the server says about the stored settings, which only admins get to know. */
export function findSettingsProblem({ config, config_schema }: AgentDetails, isRefused: boolean): SettingsProblem | null {
  if (Object.keys(config_schema).length === 0) return { kind: "plugin-missing" };

  const invalid = fieldsOf(settingGroups(config_schema, config)).filter((field) => !isStoredValid(field));
  if (invalid.length > 0) {
    const isMissing = ({ stored }: SettingField) => stored === undefined || stored === null;
    return { kind: "fields", missing: invalid.filter(isMissing), wrong: invalid.filter((field) => !isMissing(field)) };
  }
  if (!isRefused) return null;

  const storedTools = isObject(config.tools) ? Object.keys(config.tools) : [];
  const tools = storedTools.filter((key) => !(key in (config_schema.tools ?? {})));
  return tools.length > 0 ? { kind: "lost-tools", tools } : { kind: "unknown" };
}

/** Why an agent can't be talked to, or null. */
export function chatObstacle(problem: Pick<SettingsProblem, "kind"> | null, canChange: boolean): string | null {
  if (!problem) return null;
  if (problem.kind === "plugin-missing") return "Its plugin isn't installed";
  return canChange ? "Fix its settings first" : "Its settings are no longer valid";
}

const labels = (fields: SettingField[]) => joined(fields.map(({ label }) => label), "and");

export function describeProblem(problem: SettingsProblem, { agent_type, agent_type_name }: AgentDetails): string {
  const type = agent_type_name || agent_type;
  switch (problem.kind) {
    case "plugin-missing":
      return `The plugin of its type, ${type}, isn't installed on this server. Until it is, the agent can't answer.`;
    case "fields": {
      const { missing, wrong } = problem;
      const needs = missing.length > 0 && `needs ${labels(missing)}`;
      const cannotRead = wrong.length > 0 && `can't read ${labels(wrong)}`;
      const remedy = wrong.length > 0 ? "this is fixed" : missing.length > 1 ? "they are filled in" : "it's filled in";
      return `${type} ${[needs, cannotRead].filter(Boolean).join(" and ")}. Until ${remedy}, the agent can't answer.`;
    }
    case "lost-tools":
      return `${type} has no tool called ${joined(problem.tools, "or")}. Saving removes what is stored for it.`;
    case "unknown":
      return "The server doesn't accept them anymore. Saving checks them and shows what is wrong.";
  }
}

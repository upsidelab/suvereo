import { fieldLabel, isObject } from "@/lib/json-schema.ts";
import { AgentConfig, AgentConfigSchema, ExtraArgDetail, TypeInfo } from "@/lib/types.ts";

/**
 * How a setting is edited. "json" is for a setting that the server reads from JSON text, "structure" for a list or an
 * object, and "other" for a type the server only names, such as Optional.
 */
type SettingKind =
  | { kind: "text" | "checkbox" | "json" }
  | { kind: "other"; isNullable: boolean }
  | { kind: "number"; isWhole: boolean }
  | { kind: "structure"; isList: boolean };

export type SettingField = SettingKind & {
  /** Its name in the form. A key can hold a dot, which the form would read as a path. */
  name: string;
  section: keyof AgentConfig;
  /** Set for a setting of a tool. */
  tool?: { key: string; title: string };
  key: string;
  label: string;
  description: string;
  isRequired: boolean;
  /** Undefined when the agent has no value for it, which gives it its default. */
  stored: unknown;
};

export interface SettingBox {
  key: string;
  /** Absent for settings that belong to no tool. */
  title?: string;
  usedBy: string[];
  fields: SettingField[];
}

export interface SettingGroup {
  title: string;
  boxes: SettingBox[];
}

function kindOf({ container, inner_type, nullable }: TypeInfo): SettingKind {
  switch (container ?? inner_type) {
    case "str":
      return { kind: "text" };
    case "bool":
      return { kind: "checkbox" };
    case "int":
    case "float":
      return { kind: "number", isWhole: inner_type === "int" };
    case "Json":
      return { kind: "json" };
    case "list":
    case "set":
    case "tuple":
      return { kind: "structure", isList: true };
    case "dict":
      return { kind: "structure", isList: false };
    default:
      return { kind: "other", isNullable: !!nullable || inner_type === "Optional" };
  }
}

const recordOf = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {});

type Origin = Pick<SettingField, "section" | "tool">;

const readFields = (schema: Record<string, ExtraArgDetail>, config: unknown, origin: Origin) =>
  Object.entries(schema).map(([key, { type, title, description, required }]) => ({
    ...kindOf(type),
    ...origin,
    key,
    label: fieldLabel(key, title ?? ""),
    description: description ?? "",
    isRequired: !!required,
    stored: recordOf(config)[key],
  }));

/** The settings that a type asks for, with what the agent has for them, in the groups they show in. */
export function settingGroups({ agent_args = {}, prompt_input = {}, tools = {} }: AgentConfigSchema, config: AgentConfig = {}): SettingGroup[] {
  let count = 0;
  const boxOf = (box: Omit<SettingBox, "fields">, fields: ReturnType<typeof readFields>): SettingBox => ({
    ...box,
    fields: fields.map((field) => ({ ...field, name: `setting${count++}` })),
  });
  const plainBox = (section: "agent_args" | "prompt_input", schema: Record<string, ExtraArgDetail>) =>
    boxOf({ key: section, usedBy: [] }, readFields(schema, config[section], { section }));

  return [
    { title: "General", boxes: [plainBox("agent_args", agent_args)] },
    { title: "Prompt", boxes: [plainBox("prompt_input", prompt_input)] },
    {
      title: "Tools",
      boxes: Object.entries(tools).map(([key, { title, used_by, fields }]) => boxOf(
        { key, title: title || key, usedBy: used_by },
        readFields(fields, recordOf(config.tools)[key], { section: "tools", tool: { key, title: title || key } }),
      )),
    },
  ]
    .map((group) => ({ ...group, boxes: group.boxes.filter(({ fields }) => fields.length > 0) }))
    .filter(({ boxes }) => boxes.length > 0);
}

export const fieldsOf = (groups: SettingGroup[]): SettingField[] =>
  groups.flatMap(({ boxes }) => boxes.flatMap(({ fields }) => fields));

/** For where the field isn't in sight. */
export const fullLabel = ({ tool, label }: SettingField) => (tool ? `${tool.title}, ${label}` : label);

/** One that takes null can stay empty, also when it is required. */
export const needsValue = (field: SettingField) => field.isRequired && !(field.kind === "other" && field.isNullable);

/** Whether it is written as JSON. */
export const isCode = ({ kind }: SettingField) => kind === "json" || kind === "structure";

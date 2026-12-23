import { hasLossyNumber, isLossy, isObject } from "@/lib/json-schema.ts";
import { AgentConfig, AgentConfigSchema } from "@/lib/types.ts";
import { isCode, needsValue, SettingField } from "./setting-fields.ts";

/** What a control holds: text, whether a box is ticked, or null for a box that nobody set. */
export type SettingValue = string | boolean | null;
export type SettingValues = Record<string, SettingValue>;

export interface FieldProblem {
  name: string;
  message: string;
}

// What the server takes for a yes and a no.
const YES = ["true", "1", "yes", "on", "t", "y"];
const NO = ["false", "0", "no", "off", "f", "n"];

const isSet = (value: unknown) => value !== undefined && value !== null;

function parsed(text: string): { value: unknown } | null {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
}

function yesOrNo(value: unknown): boolean | null {
  const word = String(value).toLowerCase();
  if (YES.includes(word)) return true;
  return NO.includes(word) ? false : null;
}

const indented = (value: unknown) => JSON.stringify(value, null, 2);

const isNumber = (text: string, isWhole: boolean) =>
  text.trim() !== "" && (isWhole ? Number.isInteger(Number(text)) : Number.isFinite(Number(text)));

const isOfShape = (value: unknown, isList: boolean) => (isList ? Array.isArray(value) : isObject(value));

export function startValue(field: SettingField): SettingValue {
  const { kind, stored } = field;
  if (kind === "checkbox") return yesOrNo(stored);
  if (!isSet(stored)) return "";
  if (kind === "json" && typeof stored === "string") {
    const json = parsed(stored);
    return json && !hasLossyNumber(json) ? indented(json.value) : stored;
  }
  return typeof stored === "object" ? indented(stored) : String(stored);
}

export const startValues = (fields: SettingField[]): SettingValues =>
  Object.fromEntries(fields.map((field) => [field.name, startValue(field)]));

/** Whether the server can still read what the agent has, as far as the form can tell. */
export function isStoredValid(field: SettingField): boolean {
  const { kind, stored, isRequired } = field;
  if (stored === undefined) return !isRequired;
  switch (kind) {
    case "text":
      return typeof stored === "string";
    case "checkbox":
      return yesOrNo(stored) !== null;
    case "number":
      return (typeof stored === "number" || typeof stored === "string") && isNumber(String(stored), field.isWhole);
    case "json":
      return isObject(stored) || (typeof stored === "string" && parsed(stored) !== null);
    case "structure":
      return isOfShape(stored, field.isList);
    case "other":
      return true;
  }
}

const isUntouched = (field: SettingField, value: SettingValue) => value === startValue(field);

const lossyProblem = ({ kind }: SettingField) =>
  kind === "number" ? "This number is too long." : "Put numbers this long in double quotes, so they keep every digit.";

function problemOf(field: SettingField, value: SettingValue): string | null {
  if (typeof value !== "string") return null;
  if (isUntouched(field, value) && isStoredValid(field)) return hasLossyNumber(field.stored) ? lossyProblem(field) : null;
  if (value.trim() === "") return needsValue(field) ? "Fill this in." : null;
  if (field.kind === "number") {
    if (!isNumber(value, field.isWhole)) return field.isWhole ? "Enter a whole number." : "Enter a number.";
    return isLossy(Number(value)) ? lossyProblem(field) : null;
  }
  if (isCode(field)) {
    const json = parsed(value);
    if (!json) return "This isn't valid JSON.";
    if (field.kind === "structure" && !isOfShape(json.value, field.isList)) {
      return field.isList ? 'Enter a list, such as ["one", "two"].' : 'Enter an object, such as {"name": "value"}.';
    }
    return hasLossyNumber(json) ? lossyProblem(field) : null;
  }
  return null;
}

export const problemsOf = (fields: SettingField[], values: SettingValues): FieldProblem[] =>
  fields.flatMap((field) => {
    const message = problemOf(field, values[field.name]);
    return message ? [{ name: field.name, message }] : [];
  });

/** What is wrong with the value the agent has, in words for its field. */
export function storedProblemOf(field: SettingField): string | null {
  if (isStoredValid(field)) return null;
  return problemOf(field, startValue(field)) ?? (isSet(field.stored)
    ? "The saved value is of another kind. Check it, then save."
    : "This was never set. Check it, then save.");
}

/** Undefined leaves the setting out, which gives it its default. */
const emptySetting = (field: SettingField) => (field.kind === "other" && field.isNullable ? null : undefined);

function otherSetting(stored: unknown, text: string): unknown {
  const isText = typeof stored === "string" || !isSet(stored);
  const json = isText ? null : parsed(text);
  return json && typeof json.value === typeof stored ? json.value : text;
}

function toSetting(field: SettingField, value: SettingValue): unknown {
  if (typeof value !== "string") return value ?? (field.isRequired ? false : undefined);
  if (value.trim() === "" && field.kind !== "text") return emptySetting(field);
  switch (field.kind) {
    case "number":
      return Number(value);
    case "json":
      // The server parses this text. Only an object may be stored that way, the rest has to stay text to be read again.
      return isObject(parsed(value)?.value) ? value : JSON.stringify(value);
    case "structure":
      return parsed(value)?.value;
    case "other":
      return otherSetting(field.stored, value);
    default:
      return value;
  }
}

/** A setting that nobody touched goes back exactly the way it came. */
function settingToSend(field: SettingField, value: SettingValue): unknown {
  if (!isUntouched(field, value) || !isStoredValid(field)) return toSetting(field, value);
  return field.kind === "json" && field.stored !== undefined ? JSON.stringify(field.stored) : field.stored;
}

/** A stored setting that the type doesn't know. A type may allow them, or refuse the whole config for one. */
export interface Leftover {
  section: keyof AgentConfig;
  tool?: string;
  key: string;
}

interface StoredSettings {
  schema: AgentConfigSchema;
  config: AgentConfig;
  /** Those the server refused. The others stay. */
  refused: Leftover[];
}

const NOTHING_STORED: StoredSettings = { schema: {}, config: {}, refused: [] };

/** The config to send, which replaces the stored one. */
export function toConfig(fields: SettingField[], values: SettingValues, { schema, config, refused }: StoredSettings = NOTHING_STORED): AgentConfig {
  const before = (settings: unknown) => (isObject(settings) ? { ...settings } : {});
  const storedTools: Record<string, unknown> = isObject(config.tools) ? config.tools : {};
  const next: Required<AgentConfig> = {
    agent_args: before(config.agent_args),
    prompt_input: before(config.prompt_input),
    // The server refuses a tool that the type doesn't have.
    tools: Object.fromEntries(Object.keys(schema.tools ?? {}).map((key) => [key, before(storedTools[key])])),
  };
  for (const { section, tool, key } of refused) {
    const settings: Record<string, unknown> | undefined = tool === undefined ? next[section] : next.tools[tool];
    delete settings?.[key];
  }
  for (const field of fields) {
    const settings: Record<string, unknown> = field.tool ? next.tools[field.tool.key] ??= {} : next[field.section];
    const setting = settingToSend(field, values[field.name]);
    if (setting === undefined) delete settings[field.key];
    else settings[field.key] = setting;
  }
  return next;
}

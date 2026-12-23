import { fieldLabel, JsonSchema, resolveSchema } from "@/lib/json-schema.ts";

export type Config = Record<string, unknown>;

type FieldRules =
  | { kind: "text" | "secret" | "checkbox" | "json" }
  | { kind: "number"; isWhole: boolean }
  | { kind: "choice"; options: unknown[]; isClearable: boolean };

export type ConfigField = FieldRules & {
  /** Its name in the form. A key can hold a dot, which the form would read as a path. */
  name: string;
  key: string;
  label: string;
  description: string;
  /** Whether it has to be filled in, and what it is without. */
  requirement: string;
  isRequired: boolean;
  isNullable: boolean;
  default: unknown;
};

export const isFilled = (value: unknown) => value !== undefined && value !== null && value !== "";

const PLAIN_TYPES = ["string", "number", "integer", "boolean"];

/** Without a type of its own, only a union of plain values can be typed in as text. */
const isText = ({ type, anyOf, oneOf }: JsonSchema) =>
  type === "string" || !!(anyOf ?? oneOf)?.every((option) => PLAIN_TYPES.includes(option.type ?? ""));

export const optionLabel = (option: unknown) => (typeof option === "boolean" ? (option ? "Yes" : "No") : String(option));

function rulesOf(schema: JsonSchema, isNullable: boolean, isClearable: boolean): FieldRules {
  const options = schema.const !== undefined ? [schema.const] : schema.enum;
  if (options) return { kind: "choice", options, isClearable };
  switch (schema.type) {
    case "boolean":
      // A box can't tell "no" from "not set".
      return isNullable ? { kind: "choice", options: [true, false], isClearable } : { kind: "checkbox" };
    case "integer":
    case "number":
      return { kind: "number", isWhole: schema.type === "integer" };
    default:
      if (!isText(schema)) return { kind: "json" };
      return { kind: schema.format === "password" ? "secret" : "text" };
  }
}

function requirementOf({ kind }: FieldRules, isRequired: boolean, defaultValue: unknown): string {
  if (kind === "checkbox") return "";
  if (isRequired) return "Required.";
  if (!isFilled(defaultValue)) return "Optional.";
  if (kind === "choice") return "";
  return kind === "text" || kind === "number" ? `Optional, ${defaultValue} by default.` : "Optional.";
}

/** The settings to show. Those the schema hides stay in the config and are sent with it. */
export function configFields({ properties = {}, required = [], $defs }: JsonSchema): ConfigField[] {
  return Object.entries(properties)
    .filter(([, property]) => !property.hidden)
    .map(([key, property], index) => {
      const { schema, isNullable } = resolveSchema(property, $defs);
      const isRequired = required.includes(key);
      const defaultValue = property.default ?? schema.default;
      const rules = rulesOf({ ...schema, format: property.format ?? schema.format }, isNullable, !isRequired && !isFilled(defaultValue));
      return {
        ...rules,
        name: `field${index}`,
        key,
        label: fieldLabel(key, property.title),
        description: property.description ?? schema.description ?? "",
        requirement: requirementOf(rules, isRequired, defaultValue),
        isRequired,
        isNullable,
        default: defaultValue,
      };
    });
}

/** The defaults of all settings, the hidden ones too. */
export function defaultConfig({ properties = {} }: JsonSchema): Config {
  return Object.fromEntries(
    Object.entries(properties).map(([key, property]) => [key, property.default]).filter(([, value]) => isFilled(value)),
  );
}

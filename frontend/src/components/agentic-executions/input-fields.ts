import { capitalized } from "@/lib/text.ts";
import { decimalOf, JsonSchema, resolveSchema } from "./json-schema.ts";

export interface InputField {
  name: string;
  label: string;
  type: string;
  value: unknown;
  /** Describes the value, or each item when the value is a list. */
  schema: JsonSchema;
}

const UPPERCASE_WORDS: Record<string, string> = { id: "ID", ids: "IDs", url: "URL", urls: "URLs", api: "API" };

/** "user_id" → "User ID". A title that someone wrote wins over the key, one that pydantic made from the key doesn't. */
export function fieldLabel(name: string, title = ""): string {
  const words = name.replace(/([a-z\d])([A-Z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean);
  const isWritten = title !== "" && title.replace(/[\s_-]/g, "").toLowerCase() !== words.join("").toLowerCase();
  if (isWritten || words.length === 0) return isWritten ? title : name;

  return capitalized(words.map((word) => UPPERCASE_WORDS[word.toLowerCase()] ?? word.toLowerCase()).join(" "));
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const TYPE_WORDS: Record<string, string> = {
  integer: "integer",
  number: "number",
  string: "text",
  boolean: "yes or no",
  object: "group of fields",
};

const schemaType = (schema: JsonSchema) => (decimalOf(schema) ? "number" : schema.type);

function valueType(value: unknown): string | undefined {
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (Array.isArray(value)) return "array";
  return value === null || value === undefined ? undefined : typeof value;
}

function describeType(value: unknown, schema: JsonSchema, itemSchema: JsonSchema): string {
  const type = schemaType(schema) ?? valueType(value);
  if (type !== "array") return TYPE_WORDS[type ?? ""] ?? "";

  const items = Array.isArray(value) ? value : [];
  const itemTypes = new Set(items.map(valueType));
  const itemType = schemaType(itemSchema) ?? (itemTypes.size === 1 ? [...itemTypes][0] : undefined);
  const itemWord = itemType === "object" ? "groups" : TYPE_WORDS[itemType ?? ""];
  return `${itemWord ? `list of ${itemWord}` : "list"}, ${items.length}`;
}

/** Without a schema, the names and types are read from the values. */
export function inputFields(
  input: Record<string, unknown>,
  schema: JsonSchema,
  definitions: JsonSchema["$defs"],
): InputField[] {
  const { properties = {} } = resolveSchema(schema, definitions).schema;
  return Object.entries(input).map(([name, value]) => {
    const { schema: valueSchema } = resolveSchema(properties[name] ?? {}, definitions);
    const itemSchema = resolveSchema(valueSchema.items ?? {}, definitions).schema;
    return {
      name,
      label: fieldLabel(name, properties[name]?.title),
      type: describeType(value, valueSchema, itemSchema),
      value,
      schema: valueSchema.type === "array" ? itemSchema : valueSchema,
    };
  });
}

import { decimalOf, fieldLabel, JsonSchema, resolveSchema } from "@/lib/json-schema.ts";

export interface InputField {
  name: string;
  label: string;
  type: string;
  value: unknown;
  /** Describes the value, or each item when the value is a list. */
  schema: JsonSchema;
}

const TYPE_WORDS: Record<string, string> = {
  integer: "integer",
  number: "number",
  string: "text",
  boolean: "yes or no",
  object: "group of fields",
};

/** "integer", "list of text"; empty for a type without a name. */
export function typeInWords(type?: string, itemType?: string): string {
  if (type !== "array") return TYPE_WORDS[type ?? ""] ?? "";
  const itemWord = itemType === "object" ? "groups" : TYPE_WORDS[itemType ?? ""];
  return itemWord ? `list of ${itemWord}` : "list";
}

export const schemaType = (schema: JsonSchema) => (decimalOf(schema) ? "number" : schema.type);

function valueType(value: unknown): string | undefined {
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (Array.isArray(value)) return "array";
  return value === null || value === undefined ? undefined : typeof value;
}

function describeType(value: unknown, schema: JsonSchema, itemSchema: JsonSchema): string {
  const type = schemaType(schema) ?? valueType(value);
  if (type !== "array") return typeInWords(type);

  const items = Array.isArray(value) ? value : [];
  const itemTypes = new Set(items.map(valueType));
  const itemType = schemaType(itemSchema) ?? (itemTypes.size === 1 ? [...itemTypes][0] : undefined);
  return `${typeInWords(type, itemType)}, ${items.length}`;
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

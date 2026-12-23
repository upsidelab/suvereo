import { schemaType, typeInWords } from "@/components/agentic-executions/input-fields.ts";
import { JsonSchema, resolveSchema } from "@/lib/json-schema.ts";
import { joined } from "@/lib/text.ts";

function countInWords(least?: number, most?: number): string | null {
  if (least && most) return least === most ? String(least) : `${least}–${most}`;
  if (least) return `at least ${least}`;
  return most ? `up to ${most}` : null;
}

function optionsOf(property: JsonSchema, definitions: JsonSchema["$defs"]): string[] {
  const { schema } = resolveSchema(property, definitions);
  const values = schema.const !== undefined ? [schema.const] : schema.enum;
  if (values?.length) return values.map(String);

  const type = schemaType(schema);
  const union = schema.anyOf ?? schema.oneOf;
  if (!type && union?.length) return union.flatMap((option) => optionsOf(option, definitions));

  const itemType = schemaType(resolveSchema(schema.items ?? {}, definitions).schema);
  const count = schema.type === "array" ? countInWords(schema.minItems, schema.maxItems) : null;
  return [[typeInWords(type, itemType) || "any value", count].filter(Boolean).join(", ")];
}

/** "user_id: integer (required), questions: list of text, 1–10 (required)" */
export function describeInput(inputSchema: JsonSchema): string {
  const { $defs } = inputSchema;
  const { schema } = resolveSchema(inputSchema, $defs);
  return Object.entries(schema.properties ?? {}).map(([key, property]) => {
    const isRequired = schema.required?.includes(key);
    // Elsewhere null says the same as leaving the field out.
    const orNull = isRequired && resolveSchema(property, $defs).isNullable ? ["null"] : [];
    const options = new Set([...optionsOf(property, $defs), ...orNull]);
    return `${key}: ${joined([...options], "or")}${isRequired ? " (required)" : ""}`;
  }).join(", ");
}

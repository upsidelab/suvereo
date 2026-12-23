import { capitalized } from "@/lib/text.ts";
import { fieldLabel } from "../input-fields.ts";
import { decimalOf, exactLimits, isLossy, JsonSchema, resolveSchema } from "../json-schema.ts";
import { patternProblem } from "./checks.ts";
import { helpFor, inSentence } from "./field-help.ts";
import { FieldRules, NumberRules, RunField, ValueRules } from "./fields.ts";

const LONG_TEXT = 120;
const LONG_TEXT_NAME = /(^|_)(comments?|content|context|descriptions?|instructions?|message|notes?|prompt|query|summary|text)$/;

function singular(label: string): string | null {
  if (!/[a-z]s$/i.test(label) || /ss$/i.test(label)) return null;
  if (/ies$/i.test(label)) return label.replace(/ies$/i, "y");
  if (/(ss|x|ch|sh)es$/i.test(label)) return label.slice(0, -2);
  return label.slice(0, -1);
}

function optionLabel(value: unknown): string {
  return typeof value === "string" ? capitalized(value.replace(/_+/g, " ").trim()) || '""' : String(value);
}

function numberRules(schema: JsonSchema): NumberRules {
  return { kind: "number", isWhole: schema.type === "integer", isDecimal: false, ...exactLimits(schema) };
}

/** Rules for one text, number or choice; null for anything else. */
function valueRules(key: string, schema: JsonSchema): ValueRules | null {
  const options = schema.const !== undefined ? [schema.const] : schema.enum;
  if (options?.length && !options.some(isLossy)) {
    return { kind: "choice", options: options.map((value) => ({ label: optionLabel(value), value })) };
  }
  const decimal = decimalOf(schema);
  if (decimal) {
    return { ...numberRules(decimal.number), isDecimal: true, pattern: decimal.pattern };
  }
  if (schema.type === "integer" || schema.type === "number") {
    return numberRules(schema);
  }
  if (schema.type === "string") {
    const { format, pattern, minLength = 0, maxLength = Infinity } = schema;
    const isLong = !format && !pattern && (maxLength === Infinity ? LONG_TEXT_NAME.test(key) : maxLength > LONG_TEXT);
    const canBeEmpty = !format && minLength === 0 && !patternProblem(pattern, "");
    return { kind: "text", isLong, format, pattern, minLength, maxLength, canBeEmpty };
  }
  return null;
}

const acceptsAnything = ({ type, anyOf, oneOf, allOf, enum: options, const: only }: JsonSchema) =>
  [type, anyOf, oneOf, allOf, options, only].every((rule) => rule === undefined);

class SchemaReader {
  constructor(private readonly definitions: JsonSchema["$defs"]) {}

  /** `openRefs` are the models this one is nested in; meeting one again means a model that contains itself. */
  fields(schema: JsonSchema, openRefs: string[]): RunField[] {
    return Object.entries(schema.properties ?? {}).map(([key, property], index) =>
      this.field(key, `field${index}`, property, schema.required?.includes(key) ?? false, openRefs));
  }

  private field(key: string, name: string, property: JsonSchema, isListedRequired: boolean, openRefs: string[]): RunField {
    const { schema, isNullable, refs } = resolveSchema(property, this.definitions);
    const label = fieldLabel(key, property.title);
    const hasDefault = property.default !== undefined && property.default !== null;
    const isOnOrOff = schema.type === "boolean" && !isNullable && hasDefault;
    const isRecursive = refs.some((ref) => openRefs.includes(ref));
    const rules: FieldRules = isOnOrOff
      ? { kind: "checkbox" }
      : this.rules(key, label, schema, [...openRefs, ...refs], isRecursive);

    const isEmptyList = rules.kind === "list" && rules.canBeEmpty;
    const whenEmpty = isNullable
      ? (isListedRequired || hasDefault ? "null" : "nothing")
      : (!isListedRequired ? "nothing" : isEmptyList ? "empty" : "error");
    const returnsToDefault = whenEmpty === "nothing" && hasDefault && ["choice", "group", "list"].includes(rules.kind);
    const field = {
      key,
      name,
      label,
      isClearable: isEmptyList || !(whenEmpty === "error" || returnsToDefault),
      canBeLeftOut: !isListedRequired,
      canBeNull: isNullable || acceptsAnything(schema),
      whenEmpty,
      default: property.default,
      ...rules,
    } as const;
    return { ...field, help: helpFor(field, { ...schema, description: property.description }, this.definitions) };
  }

  private rules(key: string, label: string, schema: JsonSchema, refs: string[], isRecursive: boolean): FieldRules {
    const value = valueRules(key, schema);
    if (value) return value;

    if (schema.type === "boolean") {
      return { kind: "choice", options: [{ label: "Yes", value: true }, { label: "No", value: false }] };
    }
    if (schema.type === "array" && schema.items && !schema.prefixItems) {
      const { schema: itemSchema, isNullable } = resolveSchema(schema.items, this.definitions);
      const item = isNullable ? null : valueRules("", itemSchema);
      if (item) {
        const { minItems = 0, maxItems = Infinity } = schema;
        return { kind: "list", item, noun: inSentence(singular(label) ?? "item"), minItems, maxItems, canBeEmpty: minItems === 0 };
      }
    }
    if (schema.type === "object" && schema.properties && !isRecursive) {
      return { kind: "group", fields: this.fields(schema, refs) };
    }
    const container = schema.type === "array" ? "list" : schema.type === "object" ? "object" : null;
    return { kind: "json", container };
  }
}

export function fieldsOf(inputSchema: JsonSchema): RunField[] {
  const { schema, refs } = resolveSchema(inputSchema, inputSchema.$defs);
  return new SchemaReader(inputSchema.$defs).fields(schema, refs);
}

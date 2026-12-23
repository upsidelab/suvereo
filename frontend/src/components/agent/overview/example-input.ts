import { decimalOf, isLossy, JsonSchema, resolveSchema } from "@/lib/json-schema.ts";
import { singular } from "@/lib/text.ts";

const EXAMPLES_BY_FORMAT: Record<string, string> = {
  date: "2026-01-31",
  time: "09:30:00",
  "date-time": "2026-01-31T09:30:00Z",
  duration: "PT30M",
  email: "name@example.com",
  uri: "https://example.com",
  uuid: "123e4567-e89b-12d3-a456-426614174000",
};

/** 1, or a number near it that the schema allows. */
function exampleNumber({
  type,
  minimum = -Infinity,
  maximum = Infinity,
  exclusiveMinimum = -Infinity,
  exclusiveMaximum = Infinity,
  multipleOf = type === "integer" ? 1 : undefined,
}: JsonSchema): number {
  if (multipleOf) {
    const first = Math.max(Math.ceil(minimum / multipleOf), Math.floor(exclusiveMinimum / multipleOf) + 1);
    const last = Math.min(Math.floor(maximum / multipleOf), Math.ceil(exclusiveMaximum / multipleOf) - 1);
    const example = Math.min(Math.max(1, first), last) * multipleOf;
    // 3 * 0.1 is 0.30000000000000004.
    return Number.isInteger(multipleOf) ? example : Number(example.toPrecision(12));
  }
  const least = Math.max(minimum, exclusiveMinimum);
  const most = Math.min(maximum, exclusiveMaximum);
  const isAllowed = (value: number) =>
    Number.isFinite(value) && value >= minimum && value <= maximum && value > exclusiveMinimum && value < exclusiveMaximum;
  return [1, least, most, least + 1, most - 1, (least + most) / 2].find(isAllowed) ?? 1;
}

class ExampleWriter {
  constructor(private readonly definitions: JsonSchema["$defs"]) {}

  /** Only what the server can't do without. `openRefs` are the models this one is nested in. */
  object(schema: JsonSchema, openRefs: string[]): Record<string, unknown> {
    const { properties = {}, required = [] } = schema;
    return Object.fromEntries(Object.entries(properties)
      .filter(([key]) => required.includes(key))
      .map(([key, property]) => [key, this.value(key, property, openRefs)]));
  }

  private value(name: string, property: JsonSchema, openRefs: string[]): unknown {
    const { schema, isNullable, refs } = resolveSchema(property, this.definitions);
    const given = [property.examples?.[0], schema.examples?.[0], property.default, schema.const, schema.enum?.[0]]
      .find((value) => value !== undefined && value !== null && !isLossy(value));
    if (given !== undefined) return given;
    // A model that contains itself would never end.
    if (refs.some((ref) => openRefs.includes(ref))) return isNullable ? null : {};

    const decimal = decimalOf(schema);
    if (decimal) return exampleNumber(decimal.number);
    const nested = [...openRefs, ...refs];
    const union = schema.anyOf ?? schema.oneOf;
    if (union?.length) return this.value(name, union[0], nested);

    switch (schema.type) {
      case "integer":
      case "number":
        return exampleNumber(schema);
      case "boolean":
        return true;
      case "array": {
        const item = () => this.value(singular(name) ?? "item", schema.items ?? {}, nested);
        return Array.from({ length: Math.max(1, schema.minItems ?? 0) }, item);
      }
      case "object":
        return this.object(schema, nested);
      default:
        return EXAMPLES_BY_FORMAT[schema.format ?? ""] ?? `<${name}>`;
    }
  }
}

/** The shortest input that a run can start with. What only the caller knows is in <>. */
export function exampleInput(inputSchema: JsonSchema): Record<string, unknown> {
  const { schema, refs } = resolveSchema(inputSchema, inputSchema.$defs);
  return new ExampleWriter(inputSchema.$defs).object(schema, refs);
}

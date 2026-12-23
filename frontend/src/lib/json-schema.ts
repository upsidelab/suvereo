import { capitalized } from "@/lib/text.ts";

/** The part of JSON Schema that pydantic writes for a run's input and an integration's settings. */
export interface JsonSchema {
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  allOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  examples?: unknown[];
  enum?: unknown[];
  const?: unknown;
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;
  items?: JsonSchema;
  prefixItems?: JsonSchema[];
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  /** Ours: a setting that is kept, but isn't shown. */
  hidden?: boolean;
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export interface ResolvedSchema {
  schema: JsonSchema;
  isNullable: boolean;
  /** The references that led here. */
  refs: string[];
}

/** Rounded when it was read: JavaScript doesn't hold every whole number this large. */
export const isLossy = (value: unknown) => typeof value === "number" && Math.abs(value) > Number.MAX_SAFE_INTEGER;
export const hasLossyNumber = (value: unknown): boolean =>
  typeof value === "object" && value !== null ? Object.values(value).some(hasLossyNumber) : isLossy(value);

const LIMITS = ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"] as const;

/** The limits of a number, without the rounded ones, which only the server can check. */
export const exactLimits = (schema: JsonSchema): Pick<JsonSchema, (typeof LIMITS)[number]> =>
  Object.fromEntries(LIMITS.filter((limit) => !isLossy(schema[limit])).map((limit) => [limit, schema[limit]]));

const isNull = (schema: JsonSchema) => schema.type === "null";

/** Follows references into the root's `$defs`, and takes null out of a union. */
export function resolveSchema(property: JsonSchema, definitions: JsonSchema["$defs"] = {}): ResolvedSchema {
  let schema = property;
  let isNullable = false;
  const refs: string[] = [];
  for (;;) {
    if (schema.$ref && !refs.includes(schema.$ref)) {
      refs.push(schema.$ref);
      schema = definitions[schema.$ref.split("/").pop()!] ?? {};
    } else if (schema.allOf?.length === 1) {
      schema = schema.allOf[0];
    } else if (schema.anyOf?.some(isNull)) {
      isNullable = true;
      const options = schema.anyOf.filter((option) => !isNull(option));
      schema = options.length === 1 ? options[0] : { anyOf: options };
    } else if (schema.enum?.includes(null)) {
      isNullable = true;
      schema = { ...schema, enum: schema.enum.filter((option) => option !== null) };
    } else {
      return { schema, isNullable, refs };
    }
  }
}

/** Python's Decimal, which pydantic describes as a number or a text with a pattern. */
export function decimalOf({ anyOf }: JsonSchema): { number: JsonSchema; pattern: string } | null {
  if (anyOf?.length !== 2) return null;
  const number = anyOf.find(({ type }) => type === "number");
  const pattern = anyOf.find(({ type }) => type === "string")?.pattern;
  return number && pattern ? { number, pattern } : null;
}

const UPPERCASE_WORDS: Record<string, string> = { id: "ID", ids: "IDs", url: "URL", urls: "URLs", api: "API" };

/** "user_id" → "User ID". A title that someone wrote wins over the key, one that pydantic made from the key doesn't. */
export function fieldLabel(name: string, title = ""): string {
  const words = name.replace(/([a-z\d])([A-Z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean);
  const isWritten = title !== "" && title.replace(/[\s_-]/g, "").toLowerCase() !== words.join("").toLowerCase();
  if (isWritten || words.length === 0) return isWritten ? title : name;

  return capitalized(words.map((word) => UPPERCASE_WORDS[word.toLowerCase()] ?? word.toLowerCase()).join(" "));
}

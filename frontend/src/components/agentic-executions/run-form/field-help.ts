import { exactLimits, isLossy, JsonSchema, resolveSchema } from "@/lib/json-schema.ts";
import { capitalized, joined } from "@/lib/text.ts";
import { FieldBase, FieldRules, NumberRules, TextRules } from "./fields.ts";
import { hasFilledDefault } from "./when-empty.ts";

const FORMAT_WORDS: Record<string, string> = {
  "date-time": "A date and time, such as 2026-11-23T14:30.",
  time: "A time, such as 14:30.",
  duration: "A length of time, such as PT1H30M.",
  email: "An email address.",
  uri: "A web address.",
  uuid: "An ID such as 3fa85f64-5717-4562-b3fc-2c963f66afa6.",
};

const LONGEST_SHOWN_DEFAULT = 40;

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** For the middle of a sentence; an acronym keeps its capitals. */
export const inSentence = (label: string) => (/^[A-Z]{2}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1));

function range(min: number, max: number, one: string): string {
  const noun = (count: number) => (count === 1 ? one : `${one}s`);
  if (max === Infinity) return min > 0 ? `At least ${min} ${noun(min)}` : "";
  if (min === max) return `Exactly ${min} ${noun(min)}`;
  return min > 0 ? `${min} to ${max} ${noun(max)}` : `Up to ${max} ${noun(max)}`;
}

/** "a whole number from 1 to 52" */
export function numberWords({
  isWhole, minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf,
}: Omit<NumberRules, "kind" | "isDecimal">): string {
  const noun = isWhole ? "a whole number" : "a number";
  const steps = multipleOf === undefined ? "" : `, in steps of ${multipleOf}`;
  if (minimum !== undefined && maximum !== undefined) return `${noun} from ${minimum} to ${maximum}${steps}`;
  const limits = [
    minimum !== undefined && `${minimum} or more`,
    exclusiveMinimum !== undefined && `more than ${exclusiveMinimum}`,
    maximum !== undefined && `${maximum} or less`,
    exclusiveMaximum !== undefined && `less than ${exclusiveMaximum}`,
  ].filter((limit) => limit !== false);
  return [noun, limits.join(" and ")].filter(Boolean).join(", ") + steps;
}

function valueLimits(rules: TextRules | NumberRules): string {
  if (rules.kind === "number") return `${capitalized(numberWords(rules))}.`;
  if (rules.format && FORMAT_WORDS[rules.format]) return FORMAT_WORDS[rules.format];
  // "At least 1 character" says no more than "Required".
  const length = range(rules.minLength > 1 || rules.maxLength < Infinity ? rules.minLength : 0, rules.maxLength, "character");
  return [length && `${length}.`, rules.pattern && `Has to match ${rules.pattern}`].filter(Boolean).join(" ");
}

/** The JSON to write, in words: "a list, each item an object with sku and quantity (optional)" */
function shape(property: JsonSchema, definitions: JsonSchema["$defs"], openRefs: string[] = []): string {
  const { schema, isNullable, refs } = resolveSchema(property, definitions);
  if (refs.some((ref) => openRefs.includes(ref))) return "the same again";
  const nested = (inner: JsonSchema) => shape(inner, definitions, [...openRefs, ...refs]);
  const words = () => {
    const options = schema.const !== undefined ? [schema.const] : schema.enum;
    if (options && !options.some(isLossy)) return joined(options.map((option) => JSON.stringify(option)), "or");
    const union = schema.anyOf ?? schema.oneOf;
    if (union) return joined([...new Set(union.map(nested))], "or");
    switch (schema.type) {
      case "string":
        return "text in double quotes";
      case "integer":
      case "number":
        return numberWords({ ...exactLimits(schema), isWhole: schema.type === "integer" });
      case "boolean":
        return "true or false";
      case "array":
        if (schema.prefixItems) return `a list of ${joined(schema.prefixItems.map(nested), "and")}`;
        return schema.items ? `a list, each item ${nested(schema.items)}` : "a list";
      case "object": {
        const names = Object.keys(schema.properties ?? {})
          .map((name) => (schema.required?.includes(name) ? name : `${name} (optional)`));
        return names.length > 0 ? `an object with ${joined(names, "and")}` : "an object";
      }
      default:
        return "any value";
    }
  };
  return words() + (isNullable ? " or null" : "");
}

type HelpedField = Pick<FieldBase, "isClearable" | "canBeLeftOut" | "whenEmpty" | "default"> & FieldRules;

function requirement(field: HelpedField): string {
  if (!field.isClearable) return field.whenEmpty === "error" && field.kind !== "group" ? "Required." : "";
  if (field.kind === "checkbox") return "";

  // Pydantic leaves a default that is made for each run out of the schema.
  if (field.canBeLeftOut && field.default === undefined) return "Optional, with its own default.";
  const shown = String(field.default);
  const isShown = hasFilledDefault(field) && (field.kind === "text" || field.kind === "number")
    && !isLossy(field.default) && shown.length <= LONGEST_SHOWN_DEFAULT;
  return isShown ? `Optional, ${shown} by default.` : "Optional.";
}

function limits(field: HelpedField, property: JsonSchema, definitions: JsonSchema["$defs"]): string {
  switch (field.kind) {
    case "text":
    case "number":
      return valueLimits(field);
    case "list": {
      const each = field.item.kind === "choice" ? "" : valueLimits(field.item);
      const count = range(field.minItems, field.maxItems, field.noun);
      return [count && `${count}.`, each && `Each one: ${inSentence(each)}`].filter(Boolean).join(" ");
    }
    case "json":
      return `As JSON: ${shape(property, definitions)}.`;
    default:
      return "";
  }
}

export function helpFor(field: HelpedField, property: JsonSchema, definitions: JsonSchema["$defs"]): string {
  return [requirement(field), limits(field, property, definitions), property.description && sentence(property.description)]
    .filter(Boolean).join(" ");
}

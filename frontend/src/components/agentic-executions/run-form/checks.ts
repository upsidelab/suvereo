import { isObject } from "../input-fields.ts";
import { hasLossyNumber } from "../json-schema.ts";
import { numberWords } from "./field-help.ts";
import { FieldOf, NumberRules, RunField, TextRules, ValueRules } from "./fields.ts";
import { FieldValue, FormValues, GroupValue, isBlank, isEmpty, isNumber, ListValue, TextValue } from "./values.ts";

export interface FieldProblem {
  /** The control's name in the form: "field0.text", "field1.fields.field0.text", "field2.rows.1.text" */
  path: string;
  message: string;
}

/** Where a problem of the field as a whole shows. */
export function controlPath({ name, kind }: Pick<RunField, "name" | "kind">): string {
  switch (kind) {
    case "checkbox":
      return `${name}.isChecked`;
    case "list":
      return `${name}.rows.root`;
    case "group":
      return `${name}.isIncluded`;
    default:
      return `${name}.text`;
  }
}

/** Null when it matches, or when only the server can tell: \d and \w match more letters there, and some patterns aren't JavaScript. */
export function patternProblem(pattern: string | undefined, text: string): string | null {
  if (pattern === undefined || /\P{ASCII}/u.test(text)) return null;
  try {
    return new RegExp(pattern, "u").test(text) ? null : `This has to match ${pattern}`;
  } catch {
    return null;
  }
}

function textProblem({ format, pattern, minLength, maxLength }: TextRules, text: string): string | null {
  // Python counts an emoji as one character.
  const length = Array.from(text).length;
  if (length < minLength) return `Use at least ${minLength} characters.`;
  if (length > maxLength) return `Use up to ${maxLength} characters. This has ${length}.`;
  if (format === "email" && !/^\S+@\S+\.\S+$/.test(text)) return "Enter an email address, such as name@example.com.";
  if (format === "uri" && !URL.canParse(text)) return "Enter a full web address, such as https://example.com.";
  return patternProblem(pattern, text);
}

/** Within a rounding error: 0.3 is a step of 0.1. */
function isInSteps(number: number, multipleOf: number): boolean {
  const steps = number / multipleOf;
  return Math.abs(steps - Math.round(steps)) <= 1e-9 * Math.max(1, Math.abs(steps));
}

function numberProblem(rules: NumberRules, text: string): string | null {
  const number = Number(text);
  const { minimum = -Infinity, maximum = Infinity, exclusiveMinimum = -Infinity, exclusiveMaximum = Infinity } = rules;
  const isInRange = Number.isFinite(number)
    && number >= minimum && number <= maximum && number > exclusiveMinimum && number < exclusiveMaximum;
  const isStep = rules.multipleOf === undefined || isInSteps(number, rules.multipleOf);
  if (!isNumber(rules, text) || !isInRange || !isStep) return `Enter ${numberWords(rules)}.`;
  return patternProblem(rules.pattern, text.trim());
}

function valueProblem(rules: ValueRules, text: string): string | null {
  if (rules.kind === "choice") return null;
  return rules.kind === "text" ? textProblem(rules, text) : numberProblem(rules, text);
}

const TEXT_OR_NUMBER = /"(?:\\.|[^"\\])*"|-?\d[\d.]*(?:e[+-]?\d+)?/gi;
const digitsOf = (number: string) => number.toLowerCase().split("e")[0].replace(/[-.]/g, "").replace(/^0+|0+$/g, "");

/** Whether valid JSON has a number with more digits than JavaScript keeps. */
const hasRoundedNumber = (json: string) =>
  (json.match(TEXT_OR_NUMBER) ?? []).some((part) => !part.startsWith('"') && digitsOf(part) !== digitsOf(String(Number(part))));

function jsonProblem({ container }: FieldOf<"json">, text: string): string | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return `This isn't valid JSON. ${(error as Error).message}`;
  }
  if (container === "list" && !Array.isArray(value)) return "This has to be a list, in square brackets.";
  if (container === "object" && !isObject(value)) return "This has to be an object, in curly brackets.";
  return hasLossyNumber(value) || hasRoundedNumber(text) ? "Put numbers this long in double quotes, so they keep every digit." : null;
}

function listProblems(field: FieldOf<"list">, { rows }: ListValue): FieldProblem[] {
  const { item, noun, minItems, maxItems } = field;
  const problems = rows.flatMap(({ text, whenEmpty }, index) => {
    const isLeftBlank = isBlank(item.kind, text);
    if (isLeftBlank && whenEmpty === "empty") return [];
    const blank = rows.length > minItems ? `Fill in this ${noun}, or remove it.` : `Fill in this ${noun}.`;
    const message = isLeftBlank ? blank : valueProblem(item, text);
    return message ? [{ path: `${field.name}.rows.${index}.text`, message }] : [];
  });
  if (rows.length < minItems) {
    const orNone = field.isClearable ? ", or remove them all" : "";
    problems.push({ path: controlPath(field), message: `Add at least ${minItems}${orNone}.` });
  }
  if (rows.length > maxItems) {
    problems.push({ path: controlPath(field), message: `Remove some: there can be up to ${maxItems}.` });
  }
  return problems;
}

function fieldProblems(field: RunField, value: FieldValue): FieldProblem[] {
  if (isEmpty(field, value)) {
    const message = field.kind === "choice" ? "Choose one." : "Fill in this field.";
    return "whenEmpty" in value && value.whenEmpty === "error" ? [{ path: controlPath(field), message }] : [];
  }
  switch (field.kind) {
    case "checkbox":
      return [];
    case "list":
      return listProblems(field, value as ListValue);
    case "group":
      return problemsOf(field.fields, (value as GroupValue).fields)
        .map(({ path, message }) => ({ path: `${field.name}.fields.${path}`, message }));
    default: {
      const { text } = value as TextValue;
      const message = field.kind === "json" ? jsonProblem(field, text) : valueProblem(field, text);
      return message ? [{ path: controlPath(field), message }] : [];
    }
  }
}

/** What to correct before the input can be sent, in the order of the fields. */
export const problemsOf = (fields: RunField[], values: FormValues): FieldProblem[] =>
  fields.flatMap((field) => fieldProblems(field, values[field.name]));

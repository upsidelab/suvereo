import { isObject } from "../input-fields.ts";
import { hasLossyNumber, isLossy } from "../json-schema.ts";
import { NumberRules, RunField, ValueRules, WhenEmpty } from "./fields.ts";
import { canBeEmpty } from "./when-empty.ts";

export interface TextValue {
  /** As typed, and for a choice the option's position. */
  text: string;
  whenEmpty: WhenEmpty;
}
export interface ListValue {
  rows: TextValue[];
  whenEmpty: WhenEmpty;
}
export interface GroupValue {
  isIncluded: boolean;
  fields: FormValues;
  whenEmpty: WhenEmpty;
}
export interface CheckboxValue {
  /** Null when it isn't sent; it shows the default then. */
  isChecked: boolean | null;
}
export type FieldValue = TextValue | ListValue | GroupValue | CheckboxValue;
export type FormValues = Record<string, FieldValue>;

const WHOLE_NUMBER = /^[+-]?\d+$/;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

export const isNumber = ({ isWhole }: NumberRules, text: string) => (isWhole ? WHOLE_NUMBER : NUMBER).test(text.trim());
/** Spaces are a text like any other. */
export const isBlank = (kind: RunField["kind"], text: string) => (kind === "text" ? text : text.trim()) === "";
const missing = (count: number): TextValue[] => Array.from({ length: count }, () => ({ text: "", whenEmpty: "error" }));

/** Undefined when the field can't show this value as it is. */
function valueText(rules: ValueRules, given: unknown): string | undefined {
  switch (rules.kind) {
    case "text":
      return typeof given === "string" ? given : undefined;
    case "number": {
      if (rules.isWhole && isLossy(given)) return undefined;
      const text = typeof given === "number" || typeof given === "string" ? String(given) : "";
      return isNumber(rules, text) ? text : undefined;
    }
    case "choice": {
      const index = rules.options.findIndex(({ value }) => value === given);
      return index === -1 ? undefined : String(index);
    }
  }
}

function toTextValue(rules: ValueRules, given: unknown): TextValue | undefined {
  if (given === "" && rules.kind === "text") return canBeEmpty(rules) ? { text: "", whenEmpty: "empty" } : undefined;
  const text = valueText(rules, given);
  return text === undefined ? undefined : { text, whenEmpty: "error" };
}

function emptyValue(field: RunField, whenEmpty: WhenEmpty): FieldValue {
  switch (field.kind) {
    case "checkbox":
      return { isChecked: null };
    case "list":
      return { rows: [], whenEmpty };
    case "group":
      return { isIncluded: false, fields: startValues(field.fields), whenEmpty };
    default:
      return { text: "", whenEmpty };
  }
}

/** For a field that neither an earlier run nor a default fills in. */
function blankValue(field: RunField): FieldValue {
  const value = emptyValue(field, field.whenEmpty);
  if (field.isClearable) return value;
  if (field.kind === "list") return { ...value, rows: missing(field.minItems) };
  if (field.kind === "group") return { ...value, isIncluded: true };
  return field.kind === "choice" && field.options.length === 1 ? { ...value, text: "0" } : value;
}

/** Undefined when the field can't hold this value. */
function valueOf(field: RunField, given: unknown): FieldValue | undefined {
  if (given === null) {
    if (field.canBeNull) return emptyValue(field, "null");
    return field.default === null ? emptyValue(field, "nothing") : undefined;
  }
  switch (field.kind) {
    case "checkbox":
      return typeof given === "boolean" ? { isChecked: given } : undefined;
    case "list": {
      if (!Array.isArray(given)) return undefined;
      if (given.length === 0) return field.canBeEmpty ? emptyValue(field, "empty") : undefined;
      const rows = given.map((item) => toTextValue(field.item, item));
      return rows.every((row) => row !== undefined) ? { rows, whenEmpty: field.whenEmpty } : undefined;
    }
    case "group":
      return isObject(given)
        ? { isIncluded: true, fields: startValues(field.fields, given), whenEmpty: field.whenEmpty }
        : undefined;
    case "json":
      return hasLossyNumber(given) ? undefined : { text: JSON.stringify(given, null, 2), whenEmpty: field.whenEmpty };
    default: {
      const value = toTextValue(field, given);
      return value?.text ? { ...value, whenEmpty: field.whenEmpty } : value;
    }
  }
}

function startValue(field: RunField, input?: Record<string, unknown>): FieldValue {
  if (input && field.key in input) {
    const given = valueOf(field, input[field.key]);
    if (given) return given;
  } else if (input && field.canBeLeftOut) {
    return emptyValue(field, "nothing");
  }
  if (field.default === undefined || field.default === null) return blankValue(field);
  return valueOf(field, field.default) ?? emptyValue(field, "nothing");
}

/** The values to open the form with: an earlier run's input as it was, or the defaults. */
export function startValues(fields: RunField[], input?: Record<string, unknown>): FormValues {
  return Object.fromEntries(fields.map((field) => [field.name, startValue(field, input)]));
}

/** The keys of an earlier input that the form has no field for, or can't show as they were. */
export function lostKeys(fields: RunField[], input: Record<string, unknown>, parents: string[] = []): string[][] {
  return Object.entries(input).flatMap(([key, given]) => {
    const field = fields.find((candidate) => candidate.key === key);
    const path = [...parents, key];
    if (!field) return given === null ? [] : [path];
    if (field.kind === "group" && isObject(given)) return lostKeys(field.fields, given, path);
    return valueOf(field, given) === undefined ? [path] : [];
  });
}

/** A long whole number goes out digit by digit, because JavaScript would round it. */
function wholeNumber(digits: string): unknown {
  const number = Number(digits);
  if (!isLossy(number)) return number;
  const { rawJSON } = JSON as JSON & { rawJSON?: (text: string) => unknown };
  // Pydantic reads most numbers from text too, for a browser without rawJSON.
  return rawJSON ? rawJSON(String(BigInt(digits))) : digits;
}

function toValue(rules: ValueRules, text: string): unknown {
  switch (rules.kind) {
    case "text":
      return text;
    case "choice":
      return rules.options[Number(text)].value;
    case "number": {
      const digits = text.trim();
      if (rules.isWhole) return wholeNumber(digits);
      return rules.isDecimal ? digits : Number(digits);
    }
  }
}

export function isEmpty(field: RunField, value: FieldValue): boolean {
  switch (field.kind) {
    case "checkbox":
      return (value as CheckboxValue).isChecked === null;
    case "list":
      return (value as ListValue).rows.length === 0;
    case "group":
      return !(value as GroupValue).isIncluded;
    default:
      return isBlank(field.kind, (value as TextValue).text);
  }
}

function fieldInput(field: RunField, value: FieldValue): unknown {
  switch (field.kind) {
    case "checkbox":
      return (value as CheckboxValue).isChecked;
    case "list":
      return (value as ListValue).rows.map(({ text }) => toValue(field.item, text));
    case "group":
      return toInput(field.fields, (value as GroupValue).fields);
    case "json":
      return JSON.parse((value as TextValue).text);
    default:
      return toValue(field, (value as TextValue).text);
  }
}

/** For values without problems. */
export function toInput(fields: RunField[], values: FormValues): Record<string, unknown> {
  return Object.fromEntries(fields.flatMap((field): [string, unknown][] => {
    const value = values[field.name];
    if (!isEmpty(field, value)) return [[field.key, fieldInput(field, value)]];
    const whenEmpty = "whenEmpty" in value ? value.whenEmpty : "nothing";
    if (whenEmpty === "null") return [[field.key, null]];
    return whenEmpty === "empty" ? [[field.key, field.kind === "list" ? [] : ""]] : [];
  }));
}

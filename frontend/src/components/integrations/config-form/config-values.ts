import { hasLossyNumber, isLossy } from "@/lib/json-schema.ts";
import { Config, ConfigField, isFilled } from "./config-fields.ts";

/** What the controls hold: whether a box is ticked, the index of a choice, or text. */
export type ConfigValues = Record<string, string | boolean>;

export interface FieldProblem {
  name: string;
  message: string;
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

// Settings saved with the earlier form are all text, also the numbers and the yes or no ones.
function startValue(field: ConfigField, value: unknown): string | boolean {
  if (field.kind === "checkbox") return value === true || value === "true";
  if (!isFilled(value)) return "";
  if (field.kind === "choice") {
    const index = field.options.findIndex((option) => String(option) === String(value));
    return index < 0 ? "" : String(index);
  }
  const isShownAsJson = field.kind === "json" ? typeof value !== "string" || !isJson(value) : typeof value === "object";
  return isShownAsJson ? JSON.stringify(value, null, 2) : String(value);
}

export const startValues = (fields: ConfigField[], config: Config): ConfigValues =>
  Object.fromEntries(fields.map((field) => [field.name, startValue(field, config[field.key])]));

/** What to save over the stored settings. Undefined takes a setting out. */
export function changesOf(before: Config, after: Config, filledIn: Config): Config {
  const changed = Object.keys({ ...before, ...after }).filter((key) => key in filledIn || after[key] !== before[key]);
  return Object.fromEntries(changed.map((key) => [key, after[key]]));
}

/** Undefined leaves the setting out, which gives it its default. */
function emptyValue(field: ConfigField): unknown {
  if (isFilled(field.default)) return undefined;
  if (field.isNullable) return null;
  return field.kind === "text" || field.kind === "secret" ? "" : undefined;
}

function toSetting(field: ConfigField, value: string | boolean): unknown {
  if (typeof value === "boolean") return value;
  if (value.trim() === "") return emptyValue(field);
  switch (field.kind) {
    case "choice":
      return field.options[Number(value)];
    case "number":
      return Number(value);
    case "json":
      return JSON.parse(value);
    default:
      return value;
  }
}

/**
 * The config to send. A setting that nobody touched goes back the way it came, and so does one that can't be read yet:
 * signing in needs only the address.
 */
export function toConfig(fields: ConfigField[], values: ConfigValues, config: Config): Config {
  const next = { ...config };
  for (const field of fields) {
    const value = values[field.name];
    const isUntouched = value === startValue(field, config[field.key]);
    if (isUntouched && (field.key in config || field.kind !== "checkbox")) continue;
    if (problemOf(field, value)) continue;
    const setting = toSetting(field, value);
    if (setting === undefined) delete next[field.key];
    else next[field.key] = setting;
  }
  return next;
}

function problemOf(field: ConfigField, value: string | boolean): string | null {
  if (typeof value === "boolean") return null;
  const text = value.trim();
  if (text === "") {
    if (!field.isRequired) return null;
    return field.kind === "choice" ? "Choose one." : "Fill this in.";
  }
  if (field.kind === "number" && !(field.isWhole ? Number.isInteger(Number(text)) : Number.isFinite(Number(text)))) {
    return field.isWhole ? "Enter a whole number." : "Enter a number.";
  }
  if (field.kind === "number" && field.isWhole && isLossy(Number(text))) return "This number is too long.";
  if (field.kind === "json") {
    if (!isJson(text)) return "This isn't valid JSON.";
    if (hasLossyNumber(JSON.parse(text))) return "Put numbers this long in double quotes, so they keep every digit.";
  }
  return null;
}

export const problemsOf = (fields: ConfigField[], values: ConfigValues): FieldProblem[] =>
  fields.flatMap((field) => {
    const message = problemOf(field, values[field.name]);
    return message ? [{ name: field.name, message }] : [];
  });

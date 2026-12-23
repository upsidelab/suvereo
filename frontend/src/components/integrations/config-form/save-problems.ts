import { ApiError, problemText, saveFailure } from "@/lib/api-error.ts";
import { fieldLabel, isObject } from "@/lib/json-schema.ts";
import { IntegrationType } from "@/lib/types.ts";
import { ConfigField } from "./config-fields.ts";
import { FieldProblem } from "./config-values.ts";

export interface SaveProblems {
  fields: FieldProblem[];
  /** What belongs to no field that shows. */
  message: string | null;
}

const inOurWords = (text: string, type?: IntegrationType) => (type ? text.replace(`'${type.type}'`, () => type.name) : text);

interface ProblemContext {
  fields: ConfigField[];
  type?: IntegrationType;
  failure: string;
}

/** Why the server didn't save an integration, by field where it says so. */
export function readSaveProblems(error: unknown, { fields, type, failure }: ProblemContext): SaveProblems {
  const reason = saveFailure(error, failure);
  if (reason) return { fields: [], message: reason };

  const { config, ...others } = (error as ApiError).response.data as Record<string, unknown>;
  const messages = Object.values(others).map(problemText);
  const found: SaveProblems["fields"] = [];
  for (const [key, value] of Object.entries(isObject(config) ? config : { config })) {
    if (value === undefined) continue;
    const message = problemText(value);
    const field = fields.find((candidate) => candidate.key === key);
    if (field) found.push({ name: field.name, message });
    // "config" is a problem of the settings as a whole.
    else messages.push(key === "config" ? message : `${fieldLabel(key)}: ${message}`);
  }
  const message = messages.map((text) => inOurWords(text, type)).join(" ");
  return { fields: found, message: message || (found.length > 0 ? null : `${failure} Try again.`) };
}

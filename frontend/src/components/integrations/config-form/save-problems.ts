import { ApiError, problemText } from "@/lib/api-error.ts";
import { fieldLabel, isObject } from "@/lib/json-schema.ts";
import { IntegrationType } from "@/lib/types.ts";
import { ConfigField } from "./config-fields.ts";
import { FieldProblem } from "./config-values.ts";

export interface SaveProblems {
  fields: FieldProblem[];
  /** What belongs to no field that shows. */
  message: string | null;
}

function inOurWords(text: string, type?: IntegrationType): string {
  const words = text.replace(/\bdata ?set\b/g, "workspace");
  return type ? words.replace(`'${type.type}'`, () => type.name) : words;
}

interface ProblemContext {
  fields: ConfigField[];
  type?: IntegrationType;
  failure: string;
}

/** Why the server didn't save an integration, by field where it says so. */
export function readSaveProblems(error: unknown, { fields, type, failure }: ProblemContext): SaveProblems {
  const nowhere = (message: string): SaveProblems => ({ fields: [], message });
  if (!(error instanceof ApiError)) return nowhere(`${failure} Check your connection and try again.`);

  const { status, data } = error.response;
  if (status === 403) return nowhere(`${failure} You don't have permission for it anymore.`);
  if (status === 404) return nowhere(`${failure} It is no longer here, or you lost access to it.`);
  if (status !== 400 || !isObject(data)) return nowhere(`${failure} Try again.`);

  const { config, ...others } = data;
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

import { ApiError, problemText, saveFailure } from "@/lib/api-error.ts";
import { fieldLabel, isObject } from "@/lib/json-schema.ts";
import { joined } from "@/lib/text.ts";
import { AgentConfig } from "@/lib/types.ts";
import { fullLabel, SettingField } from "./setting-fields.ts";
import { FieldProblem, Leftover } from "./setting-values.ts";

export interface SaveProblems {
  fields: FieldProblem[];
  /** What belongs to no field that shows. */
  message: string | null;
  /** What the agent has that its type doesn't know, and that the server won't have. */
  leftovers: Leftover[];
}

interface Problem {
  /** Where the server found it, such as ["config", "tools", "search", "limit"]. */
  path: string[];
  message: string;
}

function readProblems(value: unknown, path: string[] = []): Problem[] {
  if (isObject(value)) return Object.entries(value).flatMap(([key, inner]) => readProblems(inner, [...path, key]));
  return [{ path, message: problemText(value) }];
}

const pathOf = ({ section, tool, key }: SettingField) => ["config", section, ...(tool ? [tool.key] : []), key];

const last = (path: string[]) => path[path.length - 1];

/** The server names a part of a value after a dot, such as "labels.first". */
const isAt = (path: string[], fieldPath: string[]) =>
  path.length === fieldPath.length
  && fieldPath.slice(0, -1).every((part, index) => path[index] === part)
  && (last(path) === last(fieldPath) || last(path).startsWith(`${last(fieldPath)}.`));

function messageAt(path: string[], { key }: SettingField, message: string): string {
  const part = last(path).slice(key.length + 1);
  return part ? `${part}: ${message}` : message;
}

/** The setting or tool a problem is about. A check of several settings at once has an empty key. */
function subjectOf([, section, ...keys]: string[], settings: SettingField[]): string {
  const tool = section === "tools" ? settings.find((field) => field.tool?.key === keys[0])?.tool : undefined;
  return keys.filter(Boolean).map((key, index) => (index === 0 && tool ? tool.title : fieldLabel(key))).join(", ");
}

function leftoverAt([, ...keys]: string[], config: AgentConfig): Leftover | null {
  const isSetting = keys.length === (keys[0] === "tools" ? 3 : 2);
  const isStored = keys.reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), config) !== undefined;
  if (!isSetting || !isStored) return null;
  const section = keys[0] as keyof AgentConfig;
  return { section, key: last(keys), ...(section === "tools" && { tool: keys[1] }) };
}

interface ProblemContext {
  settings: SettingField[];
  /** The settings among them that have a field here. */
  shown?: SettingField[];
  /** What the agent has now. */
  stored?: AgentConfig;
  /** The other fields of the form, by what the server calls them. */
  names: Record<string, string>;
  /** "The agent couldn't be added." */
  failure: string;
}

/** Why the server didn't save an agent, by field where it says so. */
export function readSaveProblems(
  error: unknown,
  { settings, shown = settings, stored = {}, names, failure }: ProblemContext,
): SaveProblems {
  const reason = saveFailure(error, failure);
  if (reason) return { fields: [], message: reason, leftovers: [] };

  const fields: FieldProblem[] = [];
  const messages: string[] = [];
  const leftovers: Leftover[] = [];
  const leftoverNames: string[] = [];
  for (const { path, message } of readProblems((error as ApiError).response.data)) {
    const setting = settings.find((field) => isAt(path, pathOf(field)));
    const subject = subjectOf(path, settings);
    const leftover = leftoverAt(path, stored);
    if (setting && shown.includes(setting)) fields.push({ name: setting.name, message: messageAt(path, setting, message) });
    else if (setting) messages.push(`${fullLabel(setting)}, which isn't shown here: ${messageAt(path, setting, message)}`);
    else if (path[0] in names) fields.push({ name: names[path[0]], message });
    else if (leftover) {
      leftovers.push(leftover);
      leftoverNames.push(subject);
    } else messages.push(subject ? `${subject}: ${message}` : message);
  }
  if (leftovers.length > 0) {
    messages.push(`The agent still has ${joined(leftoverNames, "and")}, which its type no longer knows. Save again to remove ${leftovers.length > 1 ? "them" : "it"}.`);
  }
  return {
    fields,
    message: messages.join(" ") || (fields.length > 0 ? null : `${failure} Try again.`),
    leftovers,
  };
}

import { ApiError } from "@/lib/api-error.ts";
import { isObject } from "../input-fields.ts";
import { controlPath, FieldProblem } from "./checks.ts";
import { RunField } from "./fields.ts";

export interface StartProblems {
  fields: FieldProblem[];
  /** What belongs to no field. */
  message: string | null;
}

const toText = (value: unknown): string => (Array.isArray(value) ? value.map(toText).join(" ") : String(value));

/** Finds the field of a dotted path such as "questions.2" or "contact.name". */
function locate(fields: RunField[], path: string, message: string): FieldProblem | null {
  const field = fields
    .filter(({ key }) => path === key || path.startsWith(`${key}.`))
    .sort((one, other) => other.key.length - one.key.length)[0];
  if (!field) return null;

  const rest = path.slice(field.key.length + 1);
  if (field.kind === "group") {
    const inner = rest ? locate(field.fields, rest, message) : null;
    return { path: inner ? `${field.name}.fields.${inner.path}` : controlPath(field), message };
  }
  if (field.kind === "list") {
    const index = /^\d+/.exec(rest)?.[0];
    return { path: index ? `${field.name}.rows.${index}.text` : controlPath(field), message };
  }
  return { path: controlPath(field), message: field.kind === "json" && rest ? `${rest}: ${message}` : message };
}

function inputProblems(fields: RunField[], errors: Record<string, unknown>): StartProblems {
  const byPath = new Map<string, string>();
  const others: string[] = [];
  for (const [path, value] of Object.entries(errors)) {
    // Pydantic puts this before what a plugin's own check says.
    const message = toText(value).replace(/^(Value error|Assertion failed), /, "");
    const problem = locate(fields, path, message);
    if (problem) {
      byPath.set(problem.path, [byPath.get(problem.path), problem.message].filter(Boolean).join("; "));
    } else {
      others.push(path ? `${path}: ${message}` : message);
    }
  }
  return {
    fields: Array.from(byPath, ([path, message]) => ({ path, message })),
    message: others.join(" ") || null,
  };
}

/** Why the server didn't start a run, by field where it says so. */
export function readStartProblems(error: unknown, fields: RunField[]): StartProblems {
  const nowhere = (message: string): StartProblems => ({ fields: [], message });
  if (!(error instanceof ApiError)) {
    return nowhere("The run couldn't start. Check your connection and try again.");
  }
  const { status, data } = error.response;
  if (status === 403) return nowhere("You can't start runs with this agent anymore.");
  if (status === 404) return nowhere("This agent is no longer here, or you lost access to it.");

  const fallback = "The run couldn't start. Try again.";
  if (status !== 400 || !isObject(data)) return nowhere(fallback);

  const { input, ...others } = data;
  const problems = isObject(input) ? inputProblems(fields, input) : { fields: [], message: input ? toText(input) : null };
  const message = [problems.message, ...Object.values(others).map(toText)].filter(Boolean).join(" ");
  return { fields: problems.fields, message: message || (problems.fields.length > 0 ? null : fallback) };
}

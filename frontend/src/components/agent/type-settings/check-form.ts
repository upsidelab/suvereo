import { FieldValues } from "react-hook-form";
import { SettingField } from "./setting-fields.ts";
import { problemsOf, SettingValues } from "./setting-values.ts";

/** A resolver for a form with an agent's name and settings. */
export const checkForm = <Values extends FieldValues & { name: string }>(fields: SettingField[]) => (values: Values) => {
  const problems = problemsOf(fields, values as SettingValues);
  if (values.name.trim() === "") problems.push({ name: "name", message: "Give the agent a name." });
  return { values, errors: Object.fromEntries(problems.map(({ name, message }) => [name, { type: "check", message }])) };
};

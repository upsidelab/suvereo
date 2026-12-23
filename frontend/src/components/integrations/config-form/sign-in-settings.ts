import { JsonSchema } from "@/lib/json-schema.ts";
import { Config, ConfigField, isFilled } from "./config-fields.ts";
import { ConfigValues, FieldProblem } from "./config-values.ts";

function serverOf(address: unknown): string {
  try {
    return new URL(String(address)).origin;
  } catch {
    return String(address).trim();
  }
}

const isForOtherServer = (before: Config, address: unknown, { key }: ConfigField) =>
  isFilled(before[key]) && serverOf(address) !== serverOf(before[key]);

const secretsOf = (fields: ConfigField[]) => fields.filter(({ kind }) => kind === "secret");

/** A secret must not go to another server than the one it is for. */
export function secretProblems(fields: ConfigField[], values: ConfigValues, before: Config, addressField: ConfigField): FieldProblem[] {
  if (!isForOtherServer(before, values[addressField.name], addressField)) return [];
  return secretsOf(fields)
    .filter(({ key, name }) => isFilled(before[key]) && values[name] === before[key])
    .map(({ name }) => ({
      name,
      message: `This is for ${serverOf(before[addressField.key])}. Press Connect, or enter the one for the new address.`,
    }));
}

/** Leaves out what an earlier sign-in brought once the address or the secret it came with is another one. */
export function withoutOldSignIn(next: Config, before: Config, fields: ConfigField[], addressField: ConfigField, schema: JsonSchema): Config {
  const isMoved = isForOtherServer(before, next[addressField.key], addressField);
  const secrets = secretsOf(fields).map(({ key }) => key);
  if (!isMoved && secrets.every((key) => next[key] === before[key])) return next;

  const isHidden = (key: string) => !!schema.properties?.[key]?.hidden;
  const isOld = (key: string) => isHidden(key) || (isMoved && secrets.includes(key) && next[key] === before[key]);
  return Object.fromEntries(Object.entries(next).filter(([key]) => !isOld(key)));
}

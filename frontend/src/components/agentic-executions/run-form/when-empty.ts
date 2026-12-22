import { EmptyMeaning, FieldBase, FieldRules, WhenEmpty } from "./fields.ts";

type EmptyField = Pick<FieldBase, "canBeLeftOut" | "canBeNull" | "whenEmpty" | "default"> & FieldRules;

export interface EmptyNote {
  /** What the empty field sends. Empty when it can't be sent like this. */
  sentence: string;
  /** What it could send instead. */
  others: { meaning: EmptyMeaning; label: string }[];
}

/** Whether leaving the field out gives a value that the empty field doesn't show. */
export const hasFilledDefault = ({ default: value }: Pick<FieldBase, "default">) =>
  value !== undefined && !["null", '""', "[]", "{}"].includes(JSON.stringify(value));

export const canBeEmpty = (rules: FieldRules) => (rules.kind === "text" || rules.kind === "list") && rules.canBeEmpty;

/** What the agent gets, to compare. Undefined for a default that the schema doesn't tell. */
function outcome(field: EmptyField, meaning: WhenEmpty): string | undefined {
  if (meaning === "nothing") return JSON.stringify(field.default);
  if (meaning === "null") return "null";
  return meaning === "empty" ? JSON.stringify(field.kind === "list" ? [] : "") : "error";
}

/** Null when it goes without saying: nothing is lost, and there is nothing to choose. */
export function emptyNote(field: EmptyField, whenEmpty: WhenEmpty): EmptyNote | null {
  const sent = outcome(field, whenEmpty);
  const emptyNoun = field.kind === "list" ? "an empty list" : "empty text";
  const isDefaultHidden = hasFilledDefault(field) || field.default === undefined;
  const sentences: Record<WhenEmpty, string> = {
    nothing: "Not sent, so the default is used.",
    null: "Sends no value (null).",
    empty: `Sends ${emptyNoun}.`,
    error: "",
  };
  const others = [
    field.canBeLeftOut && { meaning: "nothing" as const, label: isDefaultHidden ? "Use the default" : "Leave it out" },
    field.canBeNull && { meaning: "null" as const, label: "Send no value" },
    canBeEmpty(field) && { meaning: "empty" as const, label: `Send ${emptyNoun}` },
  ].filter((other) => other !== false)
    .filter(({ meaning }, index, all) => outcome(field, meaning) !== sent
      && all.findIndex((other) => outcome(field, other.meaning) === outcome(field, meaning)) === index);

  if (whenEmpty === "error") return others.length > 0 ? { sentence: "", others } : null;

  const isUsual = sent === outcome(field, field.canBeLeftOut ? "nothing" : field.whenEmpty);
  const isPlain = !hasFilledDefault(field) && (field.default !== undefined || others.length === 0);
  return isUsual && isPlain ? null : { sentence: sentences[whenEmpty], others };
}

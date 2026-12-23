export interface TextRules {
  kind: "text";
  isLong: boolean;
  format?: string;
  pattern?: string;
  minLength: number;
  maxLength: number;
  canBeEmpty: boolean;
}

export interface NumberRules {
  kind: "number";
  isWhole: boolean;
  /** Python's Decimal: sent as text, so it keeps every digit. */
  isDecimal: boolean;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;
}

export interface ChoiceRules {
  kind: "choice";
  options: { label: string; value: unknown }[];
}

export type ValueRules = TextRules | NumberRules | ChoiceRules;

interface ListRules {
  kind: "list";
  item: ValueRules;
  /** What one item is called: "question" */
  noun: string;
  minItems: number;
  maxItems: number;
  canBeEmpty: boolean;
}

interface GroupRules {
  kind: "group";
  fields: RunField[];
}

/** What the form has no field for: written as JSON. */
interface JsonRules {
  kind: "json";
  container: "list" | "object" | null;
}

export type FieldRules = ValueRules | { kind: "checkbox" } | ListRules | GroupRules | JsonRules;

/** What an empty field sends: not even its key, null, or the empty text or list itself. */
export type EmptyMeaning = "nothing" | "null" | "empty";
/** "error" when it has to be filled in. */
export type WhenEmpty = EmptyMeaning | "error";

export interface FieldBase {
  /** The property's name, as the server knows it. */
  key: string;
  /** Its name in the form. Keys can hold dots, which mean a path there. */
  name: string;
  label: string;
  /** What to enter, whether it is required and its limits, in words. */
  help: string;
  /** False when it is required, or when taking its value out would silently bring back the default. */
  isClearable: boolean;
  canBeLeftOut: boolean;
  canBeNull: boolean;
  /** Until the person or an earlier run says otherwise. */
  whenEmpty: WhenEmpty;
  default: unknown;
}

export type RunField = FieldBase & FieldRules;
export type FieldOf<Kind extends FieldRules["kind"]> = FieldBase & Extract<FieldRules, { kind: Kind }>;

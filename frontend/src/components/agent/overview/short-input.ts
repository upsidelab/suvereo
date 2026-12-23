import { hasLossyNumber } from "@/lib/json-schema.ts";
import { singular } from "@/lib/text.ts";

const MOST_PARTS = 3;
const LONGEST_TEXT = 40;

function describe(key: string, value: unknown): string | null {
  if (Array.isArray(value)) {
    return value.length === 0 ? null : `${value.length} ${value.length === 1 ? singular(key) ?? key : key}`;
  }
  if (typeof value === "string") {
    const text = value.trim().replace(/\s+/g, " ");
    return text && `${key} ${text.length > LONGEST_TEXT ? `${text.slice(0, LONGEST_TEXT)}…` : text}`;
  }
  if (typeof value === "boolean") return `${key} ${value ? "yes" : "no"}`;
  return typeof value === "number" && !hasLossyNumber(value) ? `${key} ${value}` : null;
}

/** What tells one run from another: ["user_id 4821", "3 questions"] */
export const shortInput = (input: Record<string, unknown>): string[] =>
  Object.entries(input).flatMap(([key, value]) => describe(key, value) || []).slice(0, MOST_PARTS);

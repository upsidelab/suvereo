export type Branch = unknown[] | Record<string, unknown>;

export const sizeOf = (value: Branch) => (Array.isArray(value) ? value.length : Object.keys(value).length);

/** A list or an object with something in it. */
export const isBranch = (value: unknown): value is Branch =>
  typeof value === "object" && value !== null && sizeOf(value as Branch) > 0;

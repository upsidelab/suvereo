export interface Person {
  firstName?: string | null;
  lastName?: string | null;
  email: string;
}

export function fullName(person: Person): string {
  return [person.firstName, person.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

export function displayName(person: Person): string {
  return fullName(person) || person.email;
}

/** Who started a run or a conversation, as the API names them. */
export interface Starter {
  origin: "panel" | "api";
  user_email: string;
  user_first_name: string;
  user_last_name: string;
}

/** A service account's email is its name at a domain nobody writes to. */
export function starterName(starter: Starter): string {
  if (starter.origin === "api") return starter.user_email.split("@")[0];
  return displayName({
    firstName: starter.user_first_name,
    lastName: starter.user_last_name,
    email: starter.user_email,
  });
}

function lettersOf(text?: string | null): string[] {
  return Array.from(text ?? "").filter((char) => /[\p{L}\p{N}]/u.test(char));
}

export function initialsFrom(...names: (string | null | undefined)[]): string | null {
  const [first, second] = names.map(lettersOf).filter((letters) => letters.length > 0);
  if (!first) return null;
  return (second ? first[0] + second[0] : first.slice(0, 2).join("")).toUpperCase();
}

export function initialsOf(person: Person): string {
  return initialsFrom(person.firstName, person.lastName) ?? initialsFrom(person.email.split("@")[0]) ?? "?";
}

export function isEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
}

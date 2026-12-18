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

function lettersOf(text?: string | null): string[] {
  return Array.from(text ?? "").filter((char) => /[\p{L}\p{N}]/u.test(char));
}

export function initialsOf(person: Person): string {
  const first = lettersOf(person.firstName);
  const last = lettersOf(person.lastName);
  if (first.length && last.length) return (first[0] + last[0]).toUpperCase();
  const single = first.length ? first : last.length ? last : lettersOf(person.email.split("@")[0]);
  return single.slice(0, 2).join("").toUpperCase() || "?";
}

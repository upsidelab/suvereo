/** "1 step", "3 steps"; `many` is for words that need more than an "s". */
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "a, b and c" */
export const joined = (parts: string[], word: string) =>
  parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${word} ${parts[parts.length - 1]}`;

/** "questions" → "question"; null when the word doesn't look plural. */
export function singular(word: string): string | null {
  if (!/[a-z]s$/i.test(word) || /ss$/i.test(word)) return null;
  if (/ies$/i.test(word)) return word.replace(/ies$/i, "y");
  if (/(ss|x|ch|sh)es$/i.test(word)) return word.slice(0, -2);
  return word.slice(0, -1);
}

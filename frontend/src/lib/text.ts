/** "1 step", "3 steps"; `many` is for words that need more than an "s". */
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "a, b and c" */
export const joined = (parts: string[], word: string) =>
  parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${word} ${parts[parts.length - 1]}`;

import { capitalized } from "@/lib/text.ts";

// "mcp__github__search_issues" and "github__search_issues" name the server before the tool.
const SERVER_PREFIX = /^.*__(?=[^_])/;

const isAcronym = (word: string) => word.length > 1 && word === word.toUpperCase();

/** The name of a tool as people read it: "search_sources" becomes "Search sources". */
export function readableToolName(toolName: string): string {
  const words = toolName
    .replace(SERVER_PREFIX, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_.\-/:]+/)
    .filter(Boolean)
    .map((word) => (isAcronym(word) ? word : word.toLowerCase()));
  return capitalized(words.join(" ")) || toolName;
}

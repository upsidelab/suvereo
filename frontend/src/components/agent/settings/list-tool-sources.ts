import { ToolSources } from "../hooks/use-tool-sources.ts";

/** What can be chosen, and then what is chosen but can't be found anymore, so that nothing is dropped unseen. */
export function listToolSources({ options }: Pick<ToolSources, "options">, selected: number[]) {
  const unavailable = selected.filter((id) => !options.some((option) => option.id === id));
  return [
    ...options.map((option) => ({ ...option, isAvailable: true })),
    ...unavailable.map((id) => ({ id, name: "Unavailable tool source", isAvailable: false })),
  ];
}

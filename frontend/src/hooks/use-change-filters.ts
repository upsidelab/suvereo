import { NavigateOptions, useSearchParams } from "react-router-dom";
import { DEFAULT_PAGE_PARAM } from "@/components/util/paginated-table.tsx";

/** Undefined for anything that isn't an ID, which only an edited link has. */
export const readId = (text: string | null) => (/^\d+$/.test(text ?? "") ? Number(text) : undefined);

/** Writes the filters of a list to the URL and goes back to its first page. An empty value takes a filter away. */
export function useChangeFilters() {
  const [, setSearchParams] = useSearchParams();

  return (values: Record<string, string | undefined>, options?: NavigateOptions) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(DEFAULT_PAGE_PARAM);
      Object.entries(values).forEach(([name, value]) => (value ? next.set(name, value) : next.delete(name)));
      return next;
    }, options);
  };
}

import { useEffect } from "react";

/** Names the browser tab, the most specific part first. */
export function useDocumentTitle(...parts: string[]) {
  const title = [...parts, "Suvereo"].join(" · ");

  useEffect(() => {
    document.title = title;
    return () => {
      document.title = "Suvereo";
    };
  }, [title]);
}

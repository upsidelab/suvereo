import { createContext, useContext, useLayoutEffect } from "react";

export interface Crumb {
  label: string;
  to?: string;
  /** Set for text people wrote, which should not end up in the browser history. */
  hiddenFromTab?: boolean;
}

export interface Breadcrumbs {
  scope: "workspace" | "instance";
  crumbs: Crumb[];
}

export const SetBreadcrumbsContext = createContext<(breadcrumbs: Breadcrumbs | null) => void>(() => {});

/** Names the current page in the top bar, after its workspace or "Instance". */
export function useBreadcrumbs(scope: Breadcrumbs["scope"], ...crumbs: Crumb[]) {
  const setBreadcrumbs = useContext(SetBreadcrumbsContext);
  const serialized = JSON.stringify({ scope, crumbs });

  useLayoutEffect(() => {
    setBreadcrumbs(JSON.parse(serialized));
    return () => setBreadcrumbs(null);
  }, [serialized, setBreadcrumbs]);
}

export const SetOwnHeaderContext = createContext<(hasOwnHeader: boolean) => void>(() => {});

/** For a page that names itself in a header of its own. The breadcrumbs still name the browser tab. */
export function useOwnHeader() {
  const setHasOwnHeader = useContext(SetOwnHeaderContext);

  useLayoutEffect(() => {
    setHasOwnHeader(true);
    return () => setHasOwnHeader(false);
  }, [setHasOwnHeader]);
}

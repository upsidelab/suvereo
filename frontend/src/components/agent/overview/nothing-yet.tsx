import { ReactNode } from "react";

export function NothingYet({ children }: { children: ReactNode }) {
  return <p className="rounded-card border border-line-hairline px-4 py-3.5 text-small text-fg-secondary">{children}</p>;
}

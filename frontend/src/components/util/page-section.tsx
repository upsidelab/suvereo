import { ReactNode, useId } from "react";

export interface PageSectionProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function PageSection({ title, description, action, children }: PageSectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h2 id={titleId} className="text-lead font-semibold text-fg-primary">{title}</h2>
        {action}
      </div>
      {description && <p className="mb-3 text-small text-fg-secondary">{description}</p>}
      {children}
    </section>
  );
}

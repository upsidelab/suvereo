import { ReactNode, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useFormContext } from "react-hook-form";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";

export interface FormSectionProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

export function FormSection({ title, action, children }: FormSectionProps) {
  const titleId = useId();

  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex min-h-5 items-center gap-2">
        <h2 id={titleId} className="text-body font-medium text-fg-primary">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

export interface SummarySectionProps {
  title: string;
  badge?: string;
  value: string;
  detail: string;
  /** An error on one of these opens the section. */
  fields: (keyof CreateDataSetFormSchema)[];
  hasFailed?: boolean;
  isInitiallyOpen?: boolean;
  onReset: () => void;
  children: ReactNode;
}

/** A choice made for the person, on one line, with Change to open its fields. */
export function SummarySection({
  title,
  badge,
  value,
  detail,
  fields,
  hasFailed = false,
  isInitiallyOpen = false,
  onReset,
  children,
}: SummarySectionProps) {
  const { errors } = useFormContext<CreateDataSetFormSchema>().formState;
  const [isOpen, setIsOpen] = useState(isInitiallyOpen);
  const bodyRef = useRef<HTMLDivElement>(null);

  if (!isOpen && (hasFailed || fields.some((name) => errors[name]))) {
    setIsOpen(true);
  }

  const change = () => {
    flushSync(() => setIsOpen(true));
    bodyRef.current?.querySelector<HTMLElement>("[role=combobox]")?.focus();
  };

  const reset = () => {
    flushSync(() => {
      onReset();
      setIsOpen(false);
    });
    bodyRef.current?.querySelector("button")?.focus();
  };

  return (
    <FormSection
      title={title}
      action={isOpen ? (
        <Button type="button" variant="ghost" size="sm" className="-my-1 ml-auto max-sm:-mr-3" onClick={reset}>
          Reset to defaults<span className="sr-only"> for {title}</span>
        </Button>
      ) : badge && <Badge tone="warning">{badge}</Badge>}
    >
      <div
        ref={bodyRef}
        className={cn(!isOpen && "flex items-center gap-3 rounded-tray bg-surface-tray py-2.5 pl-4 pr-2")}
      >
        {isOpen ? children : (
          <>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-small">
              <span className="truncate font-medium text-fg-primary">{value}</span>
              <span className="truncate text-fg-secondary">{detail}</span>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={change}>
              Change<span className="sr-only"> {title}</span>
            </Button>
          </>
        )}
      </div>
    </FormSection>
  );
}

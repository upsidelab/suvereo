import { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";

interface CheckboxFieldProps {
  name: string;
  label: string;
  help: ReactNode;
  /** What the box shows until it is set. */
  unset?: boolean | "indeterminate";
  disabled?: boolean;
}

/** A checkbox of a form, with its label and help beside it. */
export function CheckboxField({ name, label, help, unset = false, disabled }: CheckboxFieldProps) {
  return (
    <FormField
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem className="flex gap-2 space-y-0">
          <FormControl>
            <Checkbox
              checked={value ?? unset}
              onCheckedChange={(checked) => onChange(checked === true)}
              disabled={disabled}
              className="mt-0.5"
              {...field}
            />
          </FormControl>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <FormLabel className="text-body">{label}</FormLabel>
            {help}
            <FormMessage className="break-words" />
          </div>
        </FormItem>
      )}
    />
  );
}

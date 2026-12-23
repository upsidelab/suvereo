import { ReactNode } from "react";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input, readOnlyLook } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { CheckboxField } from "@/components/util/checkbox-field.tsx";
import { cn } from "@/lib/utils.ts";
import { ConfigField, optionLabel } from "./config-fields.ts";
import { SecretInput } from "./secret-input.tsx";

const NO_CHOICE = "none";

interface ConfigFieldInputProps {
  field: ConfigField;
  /** The person can't change it. */
  isReadOnly?: boolean;
  /** It can't be changed while something is going on. */
  isLocked?: boolean;
  /** Goes under the field. */
  children?: ReactNode;
}

export function ConfigFieldInput({ field: setting, isReadOnly = false, isLocked = false, children }: ConfigFieldInputProps) {
  if (setting.kind === "checkbox") {
    const { name, label, description } = setting;
    const help = description && <FormDescription className="break-words">{description}</FormDescription>;
    return <CheckboxField name={name} label={label} help={help} disabled={isLocked} />;
  }

  const help = [setting.requirement, setting.description].filter(Boolean).join(" ");
  const text = {
    readOnly: isReadOnly || isLocked,
    placeholder: isReadOnly ? "Not set" : undefined,
    className: cn(isReadOnly && readOnlyLook),
  };
  return (
    <FormField
      name={setting.name}
      render={({ field: { onChange, ...field } }) => (
        <FormItem>
          <FormLabel>{setting.label}</FormLabel>
          {setting.kind === "choice" ? (
            <Select value={field.value} onValueChange={(next) => onChange(next === NO_CHOICE ? "" : next)} disabled={isLocked}>
              <FormControl>
                <SelectTrigger ref={field.ref}><SelectValue placeholder="Choose one" /></SelectTrigger>
              </FormControl>
              <SelectContent>
                {setting.isClearable && <SelectItem value={NO_CHOICE}>No choice</SelectItem>}
                {setting.options.map((option, index) => (
                  <SelectItem key={index} value={String(index)}>{optionLabel(option)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <FormControl>
              {setting.kind === "secret" ? (
                <SecretInput label={setting.label} onChange={onChange} {...text} {...field} />
              ) : setting.kind === "json" ? (
                <Textarea rows={4} spellCheck={false} onChange={onChange} {...text} {...field} className={cn("resize-y font-mono", text.className)} />
              ) : (
                <Input
                  autoComplete="off"
                  inputMode={setting.kind === "number" ? "decimal" : undefined}
                  onChange={onChange}
                  {...text}
                  {...field}
                />
              )}
            </FormControl>
          )}
          {help && <FormDescription className="break-words">{help}</FormDescription>}
          <FormMessage className="break-words" />
          {children}
        </FormItem>
      )}
    />
  );
}

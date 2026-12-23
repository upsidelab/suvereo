import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { CheckboxField } from "@/components/util/checkbox-field.tsx";
import { GrowingTextarea } from "@/components/util/growing-textarea.tsx";
import { isCode, needsValue, SettingField } from "./setting-fields.ts";

const CODE_FIELD = "font-mono [font-variant-ligatures:none] [overflow-wrap:anywhere] md:text-code";

function helpFor(field: SettingField, isRequirementShown: boolean): string {
  const format = !isCode(field) ? "" : field.kind === "structure" && field.isList ? "JSON list" : "JSON";
  if (field.isRequired && !needsValue(field)) return ["Can be empty.", field.description].filter(Boolean).join(" ");
  const isRequired = field.isRequired && isRequirementShown;
  const start = format && isRequired ? `${format}, required.` : format ? `${format}.` : isRequired ? "Required." : "";
  return [start, field.description].filter(Boolean).join(" ");
}

interface SettingInputProps {
  field: SettingField;
  /** Leaves out "Required" where that goes without saying. */
  isRequirementShown?: boolean;
  /** It can't be changed while something is going on. */
  isLocked: boolean;
}

export function SettingInput({ field: setting, isRequirementShown = true, isLocked }: SettingInputProps) {
  const { name, kind, label, description, isRequired, stored } = setting;
  const isUnset = stored === undefined;

  if (kind === "checkbox") {
    const text = [description, isUnset && !isRequired && "Not set, so the default applies."].filter(Boolean).join(" ");
    return (
      <CheckboxField
        name={name}
        label={label}
        help={text && <FormDescription className="break-words">{text}</FormDescription>}
        unset={isUnset && !isRequired ? "indeterminate" : false}
        disabled={isLocked}
      />
    );
  }

  const help = helpFor(setting, isRequirementShown);
  const placeholder = isUnset && !isRequired ? "Not set, so the default applies" : undefined;
  return (
    <FormField
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {kind === "number" ? (
              <Input autoComplete="off" inputMode="decimal" readOnly={isLocked} placeholder={placeholder} {...field} />
            ) : (
              <GrowingTextarea
                readOnly={isLocked}
                placeholder={placeholder}
                {...(isCode(setting) ? { spellCheck: false, className: CODE_FIELD } : {})}
                {...field}
              />
            )}
          </FormControl>
          {help && <FormDescription className="break-words">{help}</FormDescription>}
          <FormMessage className="break-words" />
        </FormItem>
      )}
    />
  );
}

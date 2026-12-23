import { useFormContext } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { SearchableSelect } from "@/components/ui/searchable-select.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { cn } from "@/lib/utils.ts";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";

// A gap, unlike space-y, leaves no room for a hidden label.
const fieldStyles = "flex min-w-0 flex-col gap-2 space-y-0";

function placeholderFor(options: string[] | undefined, hasFailed: boolean, what: string): string {
  if (options) {
    return options.length > 0 ? `Choose a ${what}` : `No ${what}s installed`;
  }
  return hasFailed ? "Not available" : "Loading…";
}

export interface ProviderFieldProps {
  name: "languageModelProvider" | "embeddingProvider";
  options: string[] | undefined;
  onChange: (provider: string) => void;
  isLabelHidden?: boolean;
}

export function ProviderField({ name, options, onChange, isLabelHidden }: ProviderFieldProps) {
  const { control } = useFormContext<CreateDataSetFormSchema>();

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={fieldStyles}>
          <FormLabel className={cn(isLabelHidden && "sr-only")}>Provider</FormLabel>
          {/* Radix reports an empty value when the options change under a chosen one. */}
          <Select value={field.value} onValueChange={(provider) => provider && onChange(provider)}>
            <FormControl>
              <SelectTrigger ref={field.ref} disabled={!options?.length}>
                <SelectValue placeholder={placeholderFor(options, false, "provider")} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options?.map((provider) => <SelectItem key={provider} value={provider}>{provider}</SelectItem>)}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface ModelFieldProps {
  name: "languageModel" | "embeddingModel";
  options: string[] | undefined;
  hasFailed: boolean;
  isLabelHidden?: boolean;
}

export function ModelField({ name, options, hasFailed, isLabelHidden }: ModelFieldProps) {
  const { control } = useFormContext<CreateDataSetFormSchema>();

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={fieldStyles}>
          <FormLabel className={cn(isLabelHidden && "sr-only")}>Model</FormLabel>
          <FormControl>
            <SearchableSelect
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              options={options}
              placeholder={placeholderFor(options, hasFailed, "model")}
              searchPlaceholder="Search models"
              emptyText="No models found."
              disabled={!options?.length}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** A choice when the model allows only some sizes, a number otherwise. */
export function VectorSizeField({ sizes }: { sizes: number[] | undefined }) {
  const { control } = useFormContext<CreateDataSetFormSchema>();

  return (
    <FormField
      control={control}
      name="embeddingVectorSize"
      render={({ field }) => (
        <FormItem className={fieldStyles}>
          <FormLabel>Dimensions</FormLabel>
          {sizes?.length ? (
            <Select value={String(field.value)} onValueChange={(size) => size && field.onChange(Number(size))}>
              <FormControl>
                <SelectTrigger ref={field.ref}><SelectValue /></SelectTrigger>
              </FormControl>
              <SelectContent>
                {sizes.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <FormControl>
              <Input inputMode="numeric" {...field} />
            </FormControl>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

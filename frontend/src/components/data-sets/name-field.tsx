import { useFormContext } from "react-hook-form";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";

export function NameField({ autoFocus }: { autoFocus?: boolean }) {
  const { control } = useFormContext<CreateDataSetFormSchema>();

  return (
    <FormField
      control={control}
      name="name"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input autoComplete="off" autoFocus={autoFocus} {...field} />
          </FormControl>
          <FormDescription>Shown in the sidebar and to everyone you add.</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

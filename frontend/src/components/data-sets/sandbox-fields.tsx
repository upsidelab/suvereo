import { UseFormReturn } from "react-hook-form";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { cn } from "@/lib/utils.ts";
import { DataSetFormSchema } from "./data-set-form-schema.ts";

// A select option can't have an empty value, so "off" stands for the empty provider.
const OFF = "off";

interface SandboxFieldsProps {
  form: UseFormReturn<DataSetFormSchema>;
  providers: string[];
  readOnly: boolean;
}

export function SandboxFields({ form, providers, readOnly }: SandboxFieldsProps) {
  const sandboxProvider = form.watch("sandboxProvider");
  const persistWorkspaceDisabled = readOnly || !sandboxProvider;

  const changeProvider = (value: string) => {
    const provider = value === OFF ? "" : value;
    form.setValue("sandboxProvider", provider, { shouldDirty: true });
    if (!provider) {
      form.setValue("sandboxPersistWorkspace", false, { shouldDirty: true });
    }
  };

  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="sandboxProvider"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Sandbox</FormLabel>
            <Select value={field.value || OFF} onValueChange={changeProvider}>
              <FormControl>
                <SelectTrigger disabled={readOnly}>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value={OFF}>Off</SelectItem>
                {providers.map((provider) => (
                  <SelectItem key={provider} value={provider}>{provider}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormDescription>Where agents with "Use sandbox" turned on run code</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="sandboxPersistWorkspace"
        render={({ field }) => (
          <FormItem className="flex items-start gap-2 space-y-0">
            <FormControl>
              <Checkbox
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                disabled={persistWorkspaceDisabled}
              />
            </FormControl>
            <div className={cn("space-y-1 leading-none", persistWorkspaceDisabled && "opacity-50")}>
              <FormLabel>Keep workspace between sessions</FormLabel>
              <FormDescription>
                Save the sandbox's files when it shuts down and restore them when the conversation continues
              </FormDescription>
            </div>
          </FormItem>
        )}
      />
    </div>
  );
}

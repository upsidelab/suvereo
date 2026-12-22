import { useFormContext } from "react-hook-form";
import { ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form.tsx";
import { CreateDataSetFormSchema } from "./data-set-form-schema.ts";

export interface ReadyMadeAgentsProps {
  /** Undefined while they load. */
  names: string[] | undefined;
}

export function ReadyMadeAgents({ names }: ReadyMadeAgentsProps) {
  const { control } = useFormContext<CreateDataSetFormSchema>();

  if (names?.length === 0) {
    return null;
  }

  return (
    <FormField
      control={control}
      name="preconfigureAgents"
      render={({ field }) => (
        <FormItem className="flex gap-3 space-y-0">
          <FormControl>
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              className="mt-0.5"
            />
          </FormControl>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <FormLabel className="text-body">
              Add ready-made agents{names && ` (${names.length})`}
            </FormLabel>
            <FormDescription>From your configured agents. You can edit or remove them later.</FormDescription>
            {names && (
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button type="button" variant="link" size="sm" className="group px-0">
                    <ChevronRightIcon className="transition-transform group-data-[state=open]:rotate-90" />
                    Show which
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent asChild>
                  <ul className="flex flex-col gap-1 py-0.5 pl-5 text-small text-fg-secondary">
                    {names.map((name) => <li key={name}>{name}</li>)}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        </FormItem>
      )}
    />
  );
}

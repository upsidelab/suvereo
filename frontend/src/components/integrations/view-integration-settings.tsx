import { useMemo } from "react";
import { FieldValues, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button.tsx";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Form } from "@/components/ui/form.tsx";
import { DialogScrollArea } from "@/components/util/dialog-scroll-area.tsx";
import { Integration } from "@/lib/types.ts";
import { ConfigFieldInput } from "./config-form/config-field-input.tsx";
import { ConfigField, configFields, defaultConfig, optionLabel } from "./config-form/config-fields.ts";
import { startValues } from "./config-form/config-values.ts";

interface ViewIntegrationSettingsProps {
  integration: Integration;
  onClose: () => void;
}

function settingAsText(field: ConfigField, value: string | boolean): string {
  if (typeof value === "boolean") return optionLabel(value);
  if (field.kind === "choice") return value && optionLabel(field.options[Number(value)]);
  return field.kind === "secret" && value ? "Set, but not shown" : value;
}

/** Everything as text, so that all settings read the same. */
function readSettings({ config, config_schema }: Integration) {
  const fields = configFields(config_schema);
  const values = startValues(fields, { ...defaultConfig(config_schema), ...config });
  return {
    fields: fields.map((field): ConfigField => ({ ...field, kind: field.kind === "json" ? "json" : "text", requirement: "" })),
    values: Object.fromEntries(fields.map((field) => [field.name, settingAsText(field, values[field.name])])),
  };
}

/** The settings for people who can't change them. */
export function ViewIntegrationSettings({ integration, onClose }: ViewIntegrationSettingsProps) {
  const { name, type, integration_type_name } = integration;
  const { fields, values } = useMemo(() => readSettings(integration), [integration]);
  const form = useForm<FieldValues>({ defaultValues: values });

  return (
    <Form {...form}>
      <DialogHeader>
        <DialogTitle>{name} settings</DialogTitle>
        <DialogDescription>{integration_type_name ?? type}. You can see these settings, but not change them.</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-col">
        <DialogScrollArea className="gap-4">
          {fields.map((field) => <ConfigFieldInput key={field.name} field={field} isReadOnly />)}
        </DialogScrollArea>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </div>
    </Form>
  );
}

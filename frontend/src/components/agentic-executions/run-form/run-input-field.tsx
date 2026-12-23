import { HTMLAttributes, KeyboardEvent, ReactNode, useId, useRef, useState } from "react";
import { ControllerRenderProps, FieldValues, get, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { capitalized } from "@/lib/text.ts";
import { cn } from "@/lib/utils.ts";
import { inSentence } from "./field-help.ts";
import { EmptyMeaning, FieldOf, RunField, ValueRules, WhenEmpty } from "./fields.ts";
import { isBlank, TextValue } from "./values.ts";
import { emptyNote } from "./when-empty.ts";

const NO_CHOICE = "none";

interface ValueInputProps extends Pick<HTMLAttributes<HTMLElement>, "id" | "aria-invalid" | "aria-describedby" | "className"> {
  rules: ValueRules;
  field: ControllerRenderProps<FieldValues, string>;
  /** Lets a choice be taken back. */
  isClearable?: boolean;
  placeholder?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

function ValueInput({ rules, isClearable, field, className, placeholder, onKeyDown, ...control }: ValueInputProps) {
  // A single line would drop the line breaks of an earlier run's text.
  const [isLong] = useState(rules.kind === "text" && (rules.isLong || field.value.includes("\n")));

  if (rules.kind === "choice") {
    return (
      <Select value={field.value} onValueChange={(next) => field.onChange(next === NO_CHOICE ? "" : next)}>
        <SelectTrigger ref={field.ref} className={className} {...control}>
          <SelectValue placeholder={placeholder ?? "Choose one"} />
        </SelectTrigger>
        <SelectContent>
          {isClearable && <SelectItem value={NO_CHOICE}>No choice</SelectItem>}
          {rules.options.map(({ label }, index) => (
            <SelectItem key={index} value={String(index)}>{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  if (isLong) {
    return <Textarea rows={3} className={cn("resize-y", className)} placeholder={placeholder} {...control} {...field} />;
  }

  const canBeNegative = rules.kind === "number" && (rules.minimum ?? rules.exclusiveMinimum ?? -1) < 0;
  const numberKeys = rules.kind === "number" && !canBeNegative ? (rules.isWhole ? "numeric" : "decimal") : undefined;
  const type = rules.kind === "text" && rules.format === "date" ? "date" : "text";
  return (
    <Input
      type={type}
      inputMode={numberKeys}
      autoComplete="off"
      placeholder={placeholder}
      className={className}
      onKeyDown={onKeyDown}
      {...control}
      {...field}
    />
  );
}

interface FieldHelpProps {
  field: RunField;
  path: string;
  isEmpty: boolean;
  /** Runs after the person picks what the empty field sends, which takes the picked button away. */
  onPicked: () => void;
  /** For a field outside a FormItem. */
  id?: string;
}

/** What to enter and, for an empty field where it matters, what it sends and could send instead. */
function FieldHelp({ field, path, isEmpty, onPicked, id }: FieldHelpProps) {
  const { setValue, clearErrors, formState: { errors } } = useFormContext();
  const whenEmpty: WhenEmpty = useWatch({ name: `${path}.whenEmpty` });
  const note = isEmpty && (whenEmpty !== "error" || get(errors, path)) ? emptyNote(field, whenEmpty) : null;
  if (!field.help && !note) return null;

  const pick = (meaning: EmptyMeaning) => {
    setValue(`${path}.whenEmpty`, meaning);
    clearErrors(path);
    onPicked();
  };

  return (
    <>
      <FormDescription className="break-words" {...(id && { id })}>
        {field.help}
        {note?.sentence && <span className="text-fg-primary"> {note.sentence}</span>}
      </FormDescription>
      {note && note.others.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {note.others.map(({ meaning, label }) => (
            <Button key={meaning} type="button" variant="link" className="h-auto p-0" onClick={() => pick(meaning)}>
              {label}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}

interface ValueFieldProps {
  field: FieldOf<"text"> | FieldOf<"number"> | FieldOf<"choice"> | FieldOf<"json">;
  path: string;
}

function ValueField({ field: rules, path }: ValueFieldProps) {
  const { setFocus } = useFormContext();
  const name = `${path}.text`;
  return (
    <FormField
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{rules.label}</FormLabel>
          <FormControl>
            {rules.kind === "json"
              ? <Textarea rows={4} spellCheck={false} className="resize-y font-mono" {...field} />
              : <ValueInput rules={rules} isClearable={rules.isClearable} field={field} />}
          </FormControl>
          <FieldHelp field={rules} path={path} isEmpty={isBlank(rules.kind, field.value)} onPicked={() => setFocus(name)} />
          <FormMessage className="break-words" />
        </FormItem>
      )}
    />
  );
}

interface CheckboxFieldProps {
  name: string;
  label: string;
  help: ReactNode;
  /** What the box shows until it is set. */
  unset?: boolean;
}

function CheckboxField({ name, label, help, unset = false }: CheckboxFieldProps) {
  return (
    <FormField
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem className="flex gap-3 space-y-0">
          <FormControl>
            <Checkbox checked={value ?? unset} onCheckedChange={(checked) => onChange(checked === true)} className="mt-0.5" {...field} />
          </FormControl>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <FormLabel className="text-body">{label}</FormLabel>
            {help}
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
}

function ListField({ field: list, path }: { field: FieldOf<"list">; path: string }) {
  const { clearErrors, setFocus, setValue, formState: { errors } } = useFormContext();
  const rowsPath = `${path}.rows`;
  const { fields, append, remove } = useFieldArray({ name: rowsPath });
  const rows = fields as (TextValue & { id: string })[];
  const addRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const error: string | undefined = get(errors, `${rowsPath}.root`)?.message;
  const canAdd = rows.length < list.maxItems;
  const canRemove = rows.length > list.minItems || list.isClearable;

  const add = () => {
    append({ text: "", whenEmpty: "error" });
    clearErrors(`${rowsPath}.root`);
  };

  // Enter would otherwise start the run from the middle of the list.
  const addOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (canAdd && event.currentTarget.value) add();
  };

  const removeRow = (index: number) => {
    remove(index);
    clearErrors(`${rowsPath}.root`);
    if (rows.length > 1) {
      setFocus(`${rowsPath}.${Math.min(index, rows.length - 2)}.text`);
    } else {
      setValue(`${path}.whenEmpty`, list.canBeEmpty ? "empty" : list.whenEmpty);
      addRef.current?.focus();
    }
  };

  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={cn(`${id}-help`, error && `${id}-error`)}
      data-invalid={error ? "" : undefined}
      className="flex flex-col gap-2"
    >
      <span id={`${id}-label`} className={cn("text-small font-medium text-fg-primary", error && "text-status-danger-text")}>
        {list.label}
      </span>
      {rows.length > 0 && (
        <div className="flex flex-col gap-4">
          {rows.map((row, index) => (
            <FormField
              key={row.id}
              name={`${rowsPath}.${index}.text`}
              render={({ field }) => (
                <FormItem>
                  <div className={cn(list.item.kind === "choice" ? "flex items-center gap-1" : "relative")}>
                    <FormLabel className="sr-only">{list.label} {index + 1}</FormLabel>
                    <FormControl>
                      <ValueInput
                        rules={list.item}
                        field={field}
                        placeholder={list.item.kind === "choice" ? undefined : `${capitalized(list.noun)} ${index + 1}`}
                        className={cn(canRemove && list.item.kind !== "choice" && "pr-11")}
                        onKeyDown={addOnEnter}
                      />
                    </FormControl>
                    {canRemove && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className={cn("shrink-0", list.item.kind !== "choice" && "absolute right-0.5 top-0.5")}
                        onClick={() => removeRow(index)}
                      >
                        <XIcon />
                        <span className="sr-only">Remove {list.noun} {index + 1}</span>
                      </Button>
                    )}
                  </div>
                  {row.whenEmpty === "empty" && field.value === "" && (
                    <FormDescription className="text-fg-primary">Sends empty text.</FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
      )}
      <FieldHelp
        id={`${id}-help`}
        field={list}
        path={path}
        isEmpty={rows.length === 0}
        onPicked={() => addRef.current?.focus()}
      />
      {error && <p id={`${id}-error`} className="text-small text-status-danger-text">{error}</p>}
      {canAdd && (
        <Button ref={addRef} type="button" variant="ghost" className="self-start" onClick={add}>
          <PlusIcon />
          Add {list.noun}
        </Button>
      )}
    </div>
  );
}

function GroupField({ field: group, path }: { field: FieldOf<"group">; path: string }) {
  const { setFocus, formState: { errors } } = useFormContext();
  const name = `${path}.isIncluded`;
  const isIncluded: boolean = useWatch({ name });
  // An earlier run can be without a group that a new one always starts with.
  const [canBeLeftOut] = useState(group.isClearable || !isIncluded);
  const id = useId();
  const error: string | undefined = get(errors, name)?.message;

  return (
    <div
      role="group"
      aria-label={group.label}
      aria-describedby={error && !canBeLeftOut ? `${id}-error` : undefined}
      data-invalid={error ? "" : undefined}
      className="flex flex-col gap-3"
    >
      {canBeLeftOut ? (
        <CheckboxField
          name={name}
          label={`Include ${inSentence(group.label)}`}
          help={<FieldHelp field={group} path={path} isEmpty={!isIncluded} onPicked={() => setFocus(name)} />}
        />
      ) : (
        <div className="flex flex-col gap-0.5">
          <span className="text-body font-medium text-fg-primary">{group.label}</span>
          {group.help && <p className="text-small text-fg-tertiary">{group.help}</p>}
          {error && <p id={`${id}-error`} className="text-small text-status-danger-text">{error}</p>}
        </div>
      )}
      {isIncluded && (
        <div className="border-l border-line-control pl-4">
          <RunInputFields fields={group.fields} path={`${path}.fields`} />
        </div>
      )}
    </div>
  );
}

function RunInputField({ field, path }: { field: RunField; path: string }) {
  switch (field.kind) {
    case "checkbox":
      return (
        <CheckboxField
          name={`${path}.isChecked`}
          label={field.label}
          help={field.help && <FormDescription>{field.help}</FormDescription>}
          unset={field.default === true}
        />
      );
    case "list":
      return <ListField field={field} path={path} />;
    case "group":
      return <GroupField field={field} path={path} />;
    default:
      return <ValueField field={field} path={path} />;
  }
}

export function RunInputFields({ fields, path }: { fields: RunField[]; path: string }) {
  return (
    <div className="flex flex-col gap-4">
      {fields.map((field) => <RunInputField key={field.name} field={field} path={`${path}.${field.name}`} />)}
    </div>
  );
}

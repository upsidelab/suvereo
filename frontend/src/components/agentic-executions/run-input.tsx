import { FileIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { isObject, JsonSchema } from "@/lib/json-schema.ts";
import { ConversationFile } from "@/lib/types.ts";
import { InputField, inputFields } from "./input-fields.ts";

interface FieldValueProps {
  value: unknown;
  schema: JsonSchema;
  definitions: JsonSchema["$defs"];
}

function FieldValue({ value, schema, definitions }: FieldValueProps) {
  if (Array.isArray(value) && value.length > 0) {
    return (
      <ol className="list-outside list-decimal pl-4">
        {value.map((item, index) => (
          <li key={index}><FieldValue value={item} schema={schema} definitions={definitions} /></li>
        ))}
      </ol>
    );
  }
  if (isObject(value) && Object.keys(value).length > 0) {
    return (
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-l border-line-control pl-3">
        {inputFields(value, schema, definitions).map((field) => (
          <div key={field.name} className="contents">
            <dt className="text-fg-tertiary">{field.label}</dt>
            <dd><FieldValue value={field.value} schema={field.schema} definitions={definitions} /></dd>
          </div>
        ))}
      </dl>
    );
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === "" || value === null || typeof value === "object") return <span className="text-fg-tertiary">Empty</span>;
  return <span className="whitespace-pre-wrap">{String(value)}</span>;
}

function FieldRow({ field, definitions }: { field: InputField } & Pick<FieldValueProps, "definitions">) {
  return (
    <TableRow className="[&:hover>td]:bg-transparent">
      <TableCell className="align-top">
        <p className="text-body font-medium">{field.label}</p>
        <p className="mt-1 text-fg-tertiary">{[field.name, field.type].filter(Boolean).join(" · ")}</p>
        <div className="leading-5"><FieldValue value={field.value} schema={field.schema} definitions={definitions} /></div>
      </TableCell>
    </TableRow>
  );
}

function FilesRow({ files }: { files: ConversationFile[] }) {
  return (
    <TableRow className="[&:hover>td]:bg-transparent">
      <TableCell>
        <p className="text-body font-medium">Files</p>
        <p className="mt-1 text-fg-tertiary">Uploaded with the run</p>
        <ul className="leading-5">
          {files.map((file) => (
            <li key={file.id} className="flex items-start gap-2">
              <FileIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-icon" />
              {file.filename}
            </li>
          ))}
        </ul>
      </TableCell>
    </TableRow>
  );
}

export interface RunInputProps {
  input: Record<string, unknown>;
  files: ConversationFile[];
  /** Names and types come from the values when the schema isn't known. */
  schema?: JsonSchema;
}

export function RunInput({ input, files, schema = {} }: RunInputProps) {
  const fields = inputFields(input, schema, schema.$defs);
  return (
    <PageSection title="Input">
      <Table className="table-fixed [overflow-wrap:anywhere]">
        <TableHeader>
          <TableRow><TableHead>Field</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {fields.map((field) => <FieldRow key={field.name} field={field} definitions={schema.$defs} />)}
          {files.length > 0 && <FilesRow files={files} />}
          {fields.length + files.length === 0 && (
            <TableRow className="[&:hover>td]:bg-transparent">
              <TableCell className="text-fg-tertiary">This run was started without input</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </PageSection>
  );
}

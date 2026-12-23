import { useRef } from "react";
import { useController } from "react-hook-form";
import { FileIcon, PaperclipIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { joined } from "@/lib/text.ts";
import { useSupportedFileExtensions } from "@/lib/use-supported-file-extensions.ts";

/** `hadFiles`: the run this one repeats had files. */
export function FilesField({ hadFiles }: { hadFiles: boolean }) {
  const { field, fieldState: { error } } = useController({ name: "files" });
  const { supportedExtensions } = useSupportedFileExtensions();
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const files: File[] = field.value;

  const remove = (index: number) => {
    field.onChange(files.filter((_, other) => other !== index));
    buttonRef.current?.focus();
  };

  return (
    <div role="group" aria-label="Files" data-invalid={error ? "" : undefined} className="flex flex-col gap-2">
      <span className="text-small font-medium text-fg-primary">Files</span>
      {files.length > 0 && (
        <ul className="flex flex-col gap-1">
          {files.map((file, index) => (
            <li key={index} className="flex items-center gap-2 rounded-control bg-surface-tray py-0.5 pl-3 pr-0.5 text-small text-fg-primary">
              <FileIcon className="size-4 shrink-0 text-icon" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(index)}>
                <XIcon />
                <span className="sr-only">Remove {file.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={supportedExtensions.join(",")}
        onChange={(event) => {
          field.onChange([...files, ...Array.from(event.target.files ?? [])]);
          // Lets the same file be chosen again after it was removed.
          event.target.value = "";
        }}
      />
      <Button ref={buttonRef} type="button" variant="outline" className="self-start" onClick={() => inputRef.current?.click()}>
        <PaperclipIcon />
        Add files
      </Button>
      <p className="text-small text-fg-tertiary">
        Optional.
        {supportedExtensions.length > 0 && ` Takes ${joined(supportedExtensions, "and")}.`}
        {hadFiles && " The files of the earlier run aren't carried over."}
      </p>
      {error && <p className="text-small text-status-danger-text">{error.message}</p>}
    </div>
  );
}

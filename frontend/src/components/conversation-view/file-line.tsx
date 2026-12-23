import type { ReactNode } from "react";
import { CircleAlertIcon, FileIcon, FileTextIcon, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { isImageFile } from "./chat-files.ts";
import type { ChatFile } from "./turns.ts";

const TEXT_EXTENSIONS = ["pdf", "txt", "csv", "md", "json"];

function iconOf(file: ChatFile) {
  if (isImageFile(file)) return ImageIcon;
  return TEXT_EXTENSIONS.includes(file.extension.toLowerCase()) ? FileTextIcon : FileIcon;
}

export interface FileLineProps {
  file: ChatFile;
  detail: ReactNode;
  /** With the file itself, or only with its download. */
  problem?: "file" | "download";
  /** Fills the tile instead of the icon. */
  pictureUrl?: string;
}

/** A file wherever it shows: its tile, its name without the extension, and a line about it. */
export function FileLine({ file, detail, problem, pictureUrl }: FileLineProps) {
  const isBroken = problem === "file";
  const Icon = isBroken ? CircleAlertIcon : iconOf(file);

  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
      <span
        className={cn(
          "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface-hover text-icon after:absolute after:inset-0 after:rounded-sm after:ring-1 after:ring-inset after:ring-line-control",
          isBroken && "bg-status-danger-subtle text-status-danger-text",
        )}
      >
        {pictureUrl && !isBroken ? <img src={pictureUrl} alt="" className="size-full object-cover" /> : <Icon className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-small font-medium text-fg-primary" title={file.name}>{file.name}</span>
        <span className={cn("block truncate text-caption text-fg-tertiary", problem && "text-status-danger-text")}>
          {detail}
        </span>
      </span>
    </span>
  );
}

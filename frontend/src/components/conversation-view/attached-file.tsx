import { XIcon } from "lucide-react";
import { Spinner } from "@/components/util/spinner.tsx";
import { cn } from "@/lib/utils.ts";
import { describeFile, formatFileSize, toChatFile } from "./chat-files.ts";
import { FileLine } from "./file-line.tsx";
import type { UploadedFile } from "./outgoing-message.ts";

export interface AttachedFileProps {
  upload: UploadedFile;
  onRemove: (id: string) => void;
}

/** A file of the message being written. */
export function AttachedFile({ upload: { id, file, preview, status }, onRemove }: AttachedFileProps) {
  const chatFile = toChatFile(file.name, null);
  const detail = {
    uploading: <span className="flex items-center gap-1"><Spinner className="size-3" />Uploading...</span>,
    uploaded: describeFile(chatFile.extension.toUpperCase(), formatFileSize(file.size)),
    failed: "Couldn't upload",
  }[status];

  return (
    <li
      className={cn(
        "flex w-[186px] max-w-full items-center gap-1 rounded-control border border-line-control bg-surface-raised p-1.5",
        status === "failed" && "border-status-danger-dot",
      )}
    >
      <FileLine file={chatFile} pictureUrl={preview} detail={detail} problem={status === "failed" ? "file" : undefined} />
      <button
        type="button"
        aria-label={`Remove ${file.name}`}
        onClick={() => onRemove(id)}
        className="flex size-6 shrink-0 items-center justify-center rounded-badge text-icon transition-colors duration-fast focus-ring hover:bg-surface-hover hover:text-fg-secondary"
      >
        <XIcon className="size-3.5" />
      </button>
    </li>
  );
}

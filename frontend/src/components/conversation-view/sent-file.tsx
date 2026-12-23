import { useState } from "react";
import { describeFile, fullFileName, isImageFile } from "./chat-files.ts";
import { DownloadButton } from "./download-button.tsx";
import { FileLine } from "./file-line.tsx";
import { useConversationFile } from "./hooks/use-conversation-file.ts";
import { ImageDialog } from "./image-dialog.tsx";
import type { ChatFile } from "./turns.ts";

export interface SentFileProps {
  file: ChatFile;
  conversationId: number | null;
}

/** A file the person sent. A picture opens large. */
export function SentFile({ file, conversationId }: SentFileProps) {
  const { previewUrl, download, downloadFailed } = useConversationFile(conversationId, file.id, isImageFile(file));
  const [isOpen, setIsOpen] = useState(false);
  const filename = fullFileName(file);
  const line = (
    <FileLine
      file={file}
      pictureUrl={previewUrl}
      detail={describeFile(
        file.extension.toUpperCase(),
        file.isGone && "No longer available",
        downloadFailed && "Couldn't download",
      )}
      problem={downloadFailed ? "download" : undefined}
    />
  );

  return (
    <div className="flex w-60 max-w-full items-center gap-1 rounded-control border border-line-control bg-surface-raised py-1.5 pl-1.5 pr-2">
      {previewUrl ? (
        <button
          type="button"
          aria-label={`Open ${filename}`}
          onClick={() => setIsOpen(true)}
          className="flex min-w-0 flex-1 rounded-sm focus-ring"
        >
          {line}
        </button>
      ) : line}
      {file.id !== null && <DownloadButton filename={filename} onDownload={download} />}
      {previewUrl && (
        <ImageDialog
          filename={filename}
          url={previewUrl}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          onDownload={download}
        />
      )}
    </div>
  );
}

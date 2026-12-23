import { useState } from "react";
import { describeFile, fullFileName, isImageFile } from "./chat-files.ts";
import { DownloadButton } from "./download-button.tsx";
import { FileLine } from "./file-line.tsx";
import { useConversationFile } from "./hooks/use-conversation-file.ts";
import type { ChatFile } from "./turns.ts";

export interface AgentFileProps {
  file: ChatFile;
  conversationId: number | null;
  version?: number;
}

export function AgentFile({ file, conversationId, version = 1 }: AgentFileProps) {
  const isImage = isImageFile(file);
  const { previewUrl, previewFailed, download, downloadFailed } = useConversationFile(conversationId, file.id, isImage);
  const [isBroken, setIsBroken] = useState(false);
  const filename = fullFileName(file);
  const hasPicture = isImage && file.id !== null && !previewFailed && !isBroken;

  return (
    <div className="w-80 max-w-full overflow-hidden rounded-control border border-line-control bg-surface-raised">
      {hasPicture && (
        // The space is there before the picture, so nothing jumps when it loads.
        <div className="h-[180px] border-b border-line-hairline bg-surface-hover">
          {previewUrl && (
            <img
              src={previewUrl}
              alt={filename}
              onError={() => setIsBroken(true)}
              className="size-full bg-surface-raised object-contain"
            />
          )}
        </div>
      )}
      <div className="flex items-center gap-1 py-1.5 pl-1.5 pr-2">
        <FileLine
          file={file}
          detail={describeFile(
            file.extension.toUpperCase(),
            version > 1 && `Version ${version}`,
            file.isGone && "No longer available",
            downloadFailed && "Couldn't download. Try again.",
          )}
          problem={downloadFailed ? "download" : undefined}
        />
        {file.id !== null && <DownloadButton filename={filename} onDownload={download} />}
      </div>
    </div>
  );
}

import { BaseBubble } from './base-bubble';
import { Download, FileText, Image, File } from 'lucide-react';
import { Button } from "@/components/ui/button.tsx";
import { fullFileName, isImageFile } from "@/components/conversation-view/chat-files.ts";
import { useConversationFile } from "@/components/conversation-view/hooks/use-conversation-file.ts";

import type { ChatFile } from './turns.ts';

interface AttachmentBubbleProps {
  variant: "primary" | "secondary";
  file: ChatFile;
  conversationId: number;
  version?: number;
  inMessageGroup?: boolean;
}

const TEXT_EXTENSIONS = ["pdf", "txt", "csv", "md", "json"];

const getFileIcon = (file: ChatFile) => {
  if (isImageFile(file)) {
    return <Image className="h-5 w-5" />;
  }
  if (TEXT_EXTENSIONS.includes(file.extension.toLowerCase())) {
    return <FileText className="h-5 w-5" />;
  }
  return <File className="h-5 w-5" />;
};

export function AttachmentBubble({ variant, file, conversationId, version, inMessageGroup }: AttachmentBubbleProps ) {
  const { previewUrl, download, downloadFailed } = useConversationFile(conversationId, file.id, isImageFile(file));
  const filename = fullFileName(file);

  return (
    <BaseBubble variant={variant} hasBackground={false} className="px-0 py-0 min-w-[25%]" inMessageGroup={inMessageGroup}>
      <div className="rounded-md border shadow-sm px-3 py-2 space-y-2">
        {previewUrl && <img src={previewUrl} alt={filename} className="max-h-80 rounded" />}
        <div className="flex items-center space-x-2">
          <div className="h-8 w-8 bg-surface-hover rounded flex items-center justify-center">
            {getFileIcon(file)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">
              {file.name}
            </div>
            <div className="text-xs opacity-60">
              {file.extension}
              {version && version > 1 ? ` · version ${version}` : ""}
              {file.isGone ? " · no longer available" : ""}
              {downloadFailed ? " · download failed" : ""}
            </div>
          </div>
          {file.id && (
            <Button variant="ghost" size="icon" title={`Download ${filename}`} onClick={() => download(filename)}>
              <Download />
            </Button>
          )}
        </div>
      </div>
    </BaseBubble>
  );
}

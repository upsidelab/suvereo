import { BaseBubble } from './base-bubble';
import { Download, FileText, Image, File } from 'lucide-react';
import { Button } from "@/components/ui/button.tsx";
import { fullFileName, isImageFile } from "@/components/conversation-view/file-messages.ts";
import { useConversationFile } from "@/components/conversation-view/hooks/use-conversation-file.ts";

import type { FileMessageProps } from './chat-session';

interface AttachmentBubbleProps {
  variant: "primary" | "secondary";
  message: FileMessageProps;
  conversationId: number;
  version?: number;
  inMessageGroup?: boolean;
}

const TEXT_EXTENSIONS = ["pdf", "txt", "csv", "md", "json"];

const getFileIcon = (message: FileMessageProps) => {
  if (isImageFile(message)) {
    return <Image className="h-5 w-5" />;
  }
  if (TEXT_EXTENSIONS.includes(message.file_type.toLowerCase())) {
    return <FileText className="h-5 w-5" />;
  }
  return <File className="h-5 w-5" />;
};

export function AttachmentBubble({ variant, message, conversationId, version, inMessageGroup }: AttachmentBubbleProps ) {
  const { previewUrl, download, downloadFailed } = useConversationFile(conversationId, message.file_id, isImageFile(message));
  const filename = fullFileName(message);

  return (
    <BaseBubble variant={variant} hasBackground={false} className="px-0 py-0 min-w-[25%]" inMessageGroup={inMessageGroup}>
      <div className="rounded-md border shadow-sm px-3 py-2 space-y-2">
        {previewUrl && <img src={previewUrl} alt={filename} className="max-h-80 rounded" />}
        <div className="flex items-center space-x-2">
          <div className="h-8 w-8 bg-surface-hover rounded flex items-center justify-center">
            {getFileIcon(message)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">
              {message.file_name}
            </div>
            <div className="text-xs opacity-60">
              {message.file_type}
              {version && version > 1 ? ` · version ${version}` : ""}
              {downloadFailed ? " · download failed" : ""}
            </div>
          </div>
          {message.file_id && (
            <Button variant="ghost" size="icon" title={`Download ${filename}`} onClick={() => download(filename)}>
              <Download />
            </Button>
          )}
        </div>
      </div>
    </BaseBubble>
  );
}

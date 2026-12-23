import { UploadIcon } from "lucide-react";
import { ChatColumn } from "./chat-column.tsx";

export interface DropZoneProps {
  /** "PDF, TXT, JPG or PNG" */
  types: string;
}

/** Covers the conversation while files are dragged over the page. The draft stays in sight. */
export function DropZone({ types }: DropZoneProps) {
  return (
    <div className="absolute inset-0 z-10">
      <ChatColumn className="h-full pb-4 pt-6">
        <div className="flex h-full flex-col items-center justify-center gap-2 rounded-composer border-2 border-dashed border-brand-solid bg-brand-subtle p-4 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-surface-raised text-brand-solid">
            <UploadIcon className="size-[18px]" />
          </span>
          <p className="text-body font-medium text-fg-primary">Drop files to attach</p>
          <p className="text-small text-fg-secondary">{types}. The agent can read them in this conversation.</p>
        </div>
      </ChatColumn>
    </div>
  );
}

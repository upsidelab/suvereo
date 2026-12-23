import { FormEvent, KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader, Send } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { FileList } from "./file-list.tsx";
import { FileUpload } from "./file-upload.tsx";
import { useFileDrag } from "./hooks/use-file-drag.ts";
import { useUploads } from "./hooks/use-uploads.ts";
import type { OutgoingMessage, UnsentMessage } from "./outgoing-message.ts";

const MAX_HEIGHT = 300;

export interface MessageComposerProps {
  /** `startedConversation` is there when an attached file already started the conversation. */
  onSubmit: (message: OutgoingMessage, startedConversation?: Promise<number>) => void;
  unsent: UnsentMessage | null;
  isLoading: boolean;
  conversationLocked?: boolean;
  conversationId?: number;
  agentId?: number;
  fileUploadEnabled?: boolean;
}

export function MessageComposer({
  onSubmit,
  unsent,
  isLoading,
  conversationLocked = false,
  conversationId,
  agentId,
  fileUploadEnabled = false,
}: MessageComposerProps) {
  const [input, setInput] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploads = useUploads(conversationId, agentId);
  const isDisabled = isLoading || conversationLocked;
  const { isDragging, stopDragging } = useFileDrag(fileUploadEnabled && !isDisabled);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const error = uploadError ?? unsent?.reason;
  const canSubmit = !isDisabled && input.trim() !== "" && uploads.files.every(({ status }) => status === "uploaded");

  const { replace } = uploads;
  useEffect(() => {
    if (!unsent) return;
    setInput(unsent.message.text);
    replace(unsent.message.files);
  }, [unsent, replace]);

  useLayoutEffect(() => {
    const element = inputRef.current!;
    element.style.height = "0px";
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
  }, [input]);

  useEffect(() => {
    if (!isLoading) inputRef.current?.focus();
  }, [isLoading]);

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({ text: input.trim(), files: uploads.files }, uploads.startedConversation.current);
    setInput("");
    uploads.replace([]);
    setUploadError(null);
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.shiftKey || event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const removeFile = (id: string) => {
    uploads.remove(id);
    setUploadError(null);
  };

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-line-hairline bg-status-danger-surface p-3 text-sm text-status-danger-text">
          {error}
        </div>
      )}

      <FileList uploadedFiles={uploads.files} handleFileRemove={removeFile} disabled={isDisabled} />

      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          submit();
        }}
        className="relative flex w-full items-center space-x-2"
      >
        <div className={cn("relative flex-1 rounded-md border bg-background", isDragging && "border-dashed")}>
          {fileUploadEnabled && (
            <FileUpload
              onFilesAdded={uploads.add}
              disabled={isDisabled}
              onClose={stopDragging}
              showUploadArea={isDragging}
              onUploadError={setUploadError}
            />
          )}
          <Textarea
            id="message"
            ref={inputRef}
            aria-label="Message"
            placeholder={conversationLocked ? "This conversation is read-only." : "Type your message..."}
            className="w-full resize-none border-0 pt-3 shadow-none focus-visible:outline-none focus-visible:ring-0"
            autoComplete="off"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={submitOnEnter}
            disabled={isDisabled}
          />
          <div className="flex">
            <Button type="submit" size="icon" className="mb-2 ml-auto mr-2" disabled={!canSubmit}>
              {isLoading ? <Loader className="h-4 w-4 animate-spin text-icon" /> : <Send className="h-4 w-4" />}
              <span className="sr-only">Send</span>
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

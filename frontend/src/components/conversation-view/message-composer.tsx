import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { plural } from "@/lib/text.ts";
import { AttachedFile } from "./attached-file.tsx";
import { ChatColumn } from "./chat-column.tsx";
import type { Attachments } from "./hooks/use-attachments.ts";
import { MessageNotice } from "./message-notice.tsx";
import type { OutgoingMessage, UnsentMessage, UploadedFile } from "./outgoing-message.ts";

export interface MessageComposerProps {
  attachments: Attachments;
  /** `startedConversation` is there when an attached file already started the conversation. */
  onSubmit: (message: OutgoingMessage, startedConversation?: Promise<number>) => void;
  unsent: UnsentMessage | null;
  onEdit?: () => void;
  /** The next message can be written meanwhile, not sent. */
  isAnswering?: boolean;
  isStarting?: boolean;
  placeholder: string;
  /** Who the message goes to. */
  agent: ReactNode;
}

function whyNotReady(files: UploadedFile[]): string | null {
  const failed = files.filter(({ status }) => status === "failed").length;
  if (failed > 0) return failed === 1 ? "Remove the failed file" : `Remove ${failed} failed files`;
  const uploading = files.filter(({ status }) => status === "uploading").length;
  return uploading > 0 ? `Waiting for ${plural(uploading, "upload")}` : null;
}

export function MessageComposer({
  attachments,
  onSubmit,
  unsent,
  onEdit,
  isAnswering = false,
  isStarting = false,
  placeholder,
  agent,
}: MessageComposerProps) {
  const { files, replace, startedConversation } = attachments;
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const restored = useRef<UnsentMessage | null>(null);
  const filesProblem = whyNotReady(files);
  const hasText = input.trim() !== "";
  const canSubmit = hasText && !isAnswering && !isStarting && !filesProblem;
  const hint = filesProblem ?? (isAnswering && hasText ? "Waiting for the answer" : null);
  const error = attachments.error ?? unsent?.reason;

  useEffect(() => {
    if (!unsent || restored.current === unsent) return;
    restored.current = unsent;
    setInput((written) => [unsent.message.text, written].filter(Boolean).join("\n\n"));
    replace((added) => [...unsent.message.files, ...added]);
  }, [unsent, replace]);

  useLayoutEffect(() => {
    const element = inputRef.current!;
    element.style.height = "0px";
    element.style.height = `${element.scrollHeight}px`;
  }, [input]);

  useEffect(() => {
    // On a touch screen this would open the keyboard over the conversation.
    if (matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, []);

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({ text: input.trim(), files }, startedConversation.current);
    setInput("");
    replace([]);
    attachments.setError(null);
    inputRef.current?.focus();
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.shiftKey || event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const removeFile = (id: string) => {
    attachments.remove(id);
    attachments.setError(null);
    inputRef.current?.focus();
  };

  return (
    <ChatColumn className="shrink-0 space-y-2 pb-4">
      {error && <div role="alert"><MessageNotice>{error}</MessageNotice></div>}
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          submit();
        }}
        className="space-y-2 rounded-composer border border-line-control bg-surface-raised px-3 pb-3 pt-4 shadow-raised"
      >
        {files.length > 0 && (
          <ul aria-label="Attached files" className="flex max-h-32 flex-wrap gap-2 overflow-y-auto px-1">
            {files.map((file) => <AttachedFile key={file.id} upload={file} onRemove={removeFile} />)}
          </ul>
        )}
        <Textarea
          id="message"
          ref={inputRef}
          rows={1}
          aria-label="Message"
          placeholder={placeholder}
          autoComplete="off"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            onEdit?.();
          }}
          onKeyDown={submitOnEnter}
          readOnly={isStarting}
          className="max-h-[min(300px,35dvh)] min-h-0 resize-none rounded-none border-0 bg-transparent px-2 py-0 leading-[26px] focus-visible:ring-0 md:text-chat"
        />
        <div className="flex items-center gap-1">
          {attachments.canAttach && (
            <>
              <input {...attachments.getInputProps()} />
              <ButtonWithTooltip
                type="button"
                variant="ghost"
                size="icon-sm"
                tooltip="Attach files"
                disabled={isStarting}
                onClick={attachments.openPicker}
                className="shrink-0"
              >
                <PlusIcon />
              </ButtonWithTooltip>
            </>
          )}
          {agent}
          <p role="status" className="ml-auto shrink-0 px-2 text-caption text-fg-secondary">{hint}</p>
          <Button type="submit" aria-label="Send" disabled={!canSubmit} className="size-8 shrink-0 rounded-full p-0">
            <ArrowUpIcon />
          </Button>
        </div>
      </form>
      <p className="text-center text-caption text-fg-tertiary">Agents can make mistakes. Check important information.</p>
    </ChatColumn>
  );
}

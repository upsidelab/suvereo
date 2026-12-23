import { Markdown } from "./markdown.tsx";
import { SentFile } from "./sent-file.tsx";
import type { ChatFile, Question } from "./turns.ts";

export interface QuestionMessageProps {
  question: Question | null;
  attachments: ChatFile[];
  conversationId: number | null;
}

export function QuestionMessage({ question, attachments, conversationId }: QuestionMessageProps) {
  if (question?.type === "event") {
    return (
      <div className="max-w-[90%] self-start rounded-hero bg-surface-tray px-4 py-2.5">
        <h2 className="sr-only">Event</h2>
        <Markdown text={question.text} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <h2 className="sr-only">Question</h2>
      {attachments.length > 0 && (
        <div className="flex max-w-full flex-wrap justify-end gap-1.5">
          {attachments.map((file, index) => <SentFile key={index} file={file} conversationId={conversationId} />)}
        </div>
      )}
      {question && (
        <p className="max-w-[90%] whitespace-pre-wrap break-words rounded-hero bg-surface-hover px-4 py-2.5 text-chat text-fg-primary">
          {question.text}
        </p>
      )}
    </div>
  );
}

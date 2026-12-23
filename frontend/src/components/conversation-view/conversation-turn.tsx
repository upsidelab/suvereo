import { memo } from "react";
import { AgentFile } from "./agent-file.tsx";
import { AnswerActions } from "./answer-actions.tsx";
import type { ConnectionState } from "./chat-connection.ts";
import { Markdown } from "./markdown.tsx";
import { MessageNotice } from "./message-notice.tsx";
import { QuestionMessage } from "./question-message.tsx";
import { TurnSteps } from "./turn-steps.tsx";
import type { ChatFile, Turn } from "./turns.ts";

export interface ConversationTurnProps {
  turn: Turn;
  /** Null while the conversation is being created. */
  conversationId: number | null;
  /** Which version of a file each one of the agent's files is. */
  versions: Map<ChatFile, number>;
  canRate: boolean;
  /** Only the last turn of a conversation can be waiting for its answer. */
  connection: ConnectionState;
}

/** `versions` is a new map at every word, but those of a turn's own files only change with the turn. */
const looksTheSame = (before: ConversationTurnProps, after: ConversationTurnProps): boolean =>
  before.turn === after.turn
  && before.conversationId === after.conversationId
  && before.canRate === after.canRate
  && before.connection === after.connection;

export const ConversationTurn = memo(function ConversationTurn({
  turn,
  conversationId,
  versions,
  canRate,
  connection,
}: ConversationTurnProps) {
  const { question, attachments, answer, answerId, files, notice, progress } = turn;
  const hasReply = progress !== null || turn.steps.length > 0 || answer !== "" || files.length > 0 || notice !== null;
  const isWriting = progress !== null && !progress.haveWordsEnded && !progress.isCut && connection === "ok";

  return (
    <article className="flex flex-col gap-8">
      {(question || attachments.length > 0) && (
        <QuestionMessage question={question} attachments={attachments} conversationId={conversationId} />
      )}
      {hasReply && <div className="flex min-w-0 flex-col gap-4">
        <h2 className="sr-only">Answer</h2>
        <TurnSteps turn={turn} connection={connection} />
        {answer && <Markdown text={answer} ending={notice ? "cut" : isWriting ? "writing" : undefined} />}
        {files.length > 0 && (
          <div className="flex flex-col gap-2">
            {files.map((file, index) => (
              <AgentFile key={index} file={file} conversationId={conversationId} version={versions.get(file)} />
            ))}
          </div>
        )}
        {answer && answerId !== null && !notice && (
          <AnswerActions answer={answer} answerId={answerId} canRate={canRate} />
        )}
        {notice && <MessageNotice>{notice}</MessageNotice>}
      </div>}
    </article>
  );
}, looksTheSame);

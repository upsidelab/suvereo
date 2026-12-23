import { describeProgress } from "./answer-status.ts";
import { AttachmentBubble } from "./attachment-bubble.tsx";
import type { ConnectionState } from "./chat-connection.ts";
import { MessageBubble } from "./message-bubble.tsx";
import { MessageBubbleTyping } from "./message-bubble-typing.tsx";
import { MessageError } from "./message-error.tsx";
import { TurnSteps } from "./turn-steps.tsx";
import { type ChatFile, isRunning, type Turn } from "./turns.ts";

export interface ConversationTurnProps {
  turn: Turn;
  conversationId: number;
  /** Which version of a file each one of the agent's files is. */
  versions: Map<ChatFile, number>;
  canGiveFeedback: boolean;
  /** Only the last turn of a conversation can be waiting for its answer. */
  connection: ConnectionState;
}

export function ConversationTurn({ turn, conversationId, versions, canGiveFeedback, connection }: ConversationTurnProps) {
  const { question, attachments, answer, answerId, files, notice } = turn;
  const isStill = turn.steps.length === 0 && (answer === "" || !!turn.progress?.isCut);
  const isWaiting = isRunning(turn) && (connection === "reconnecting" || (connection === "ok" && isStill));

  return (
    <div className="space-y-4">
      {attachments.map((file, index) => (
        <AttachmentBubble
          key={index}
          variant="primary"
          file={file}
          conversationId={conversationId}
          inMessageGroup={index > 0}
        />
      ))}
      {question && (
        <MessageBubble
          text={question.text}
          variant={question.type === "human" ? "primary" : "secondary"}
          questionId={null}
          inMessageGroup={attachments.length > 0}
        />
      )}
      <TurnSteps turn={turn} />
      {answer && (
        <MessageBubble text={answer} variant="secondary" questionId={answerId} canGiveFeedback={canGiveFeedback} />
      )}
      {files.map((file, index) => (
        <AttachmentBubble
          key={index}
          variant="secondary"
          file={file}
          conversationId={conversationId}
          version={versions.get(file)}
        />
      ))}
      {isWaiting && <MessageBubbleTyping statusText={describeProgress(turn, connection)} />}
      {notice && <MessageError text={notice} />}
    </div>
  );
}

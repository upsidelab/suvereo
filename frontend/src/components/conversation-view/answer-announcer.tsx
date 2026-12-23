import { useEffect, useRef } from "react";
import { describeProgress } from "./answer-status.ts";
import type { ConnectionState } from "./chat-connection.ts";
import { isRunning, type Turn } from "./turns.ts";

export interface AnswerAnnouncerProps {
  /** The last one, unless its message came back: then there is nothing to tell. */
  turn: Turn | undefined;
  connection: ConnectionState;
}

/** Tells screen readers what the agent is doing, and how it ended when they were there for it. */
export function AnswerAnnouncer({ turn, connection }: AnswerAnnouncerProps) {
  const isAnswering = isRunning(turn);
  const wasAnswering = useRef(false);

  useEffect(() => {
    if (isAnswering || !turn) wasAnswering.current = isAnswering;
  }, [isAnswering, turn]);

  const describe = () => {
    if (!turn || connection === "lost") return "";
    if (isAnswering) return describeProgress(turn, connection);
    return wasAnswering.current ? turn.notice ?? "Answer ready" : "";
  };

  return <p role="status" className="sr-only">{describe()}</p>;
}

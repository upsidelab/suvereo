import type { Conversation } from "@/lib/types.ts";

export type ReadOnlyReason = "run" | "someone-else" | "agent-deleted" | "agent-broken" | "no-permission";

export interface Reader {
  email: string | undefined;
  canConverse: boolean;
}

/** Why this person can't write in a conversation; null when they can. */
export function readOnlyReason(conversation: Conversation, reader: Reader): ReadOnlyReason | null {
  if (conversation.is_execution_conversation) return "run";
  if (conversation.user_email !== reader.email) return "someone-else";
  if (conversation.agent.deleted_at) return "agent-deleted";
  if (conversation.agent.corrupted) return "agent-broken";
  return reader.canConverse ? null : "no-permission";
}

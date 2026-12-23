import { ApiError, errorDetail } from "@/lib/api-error.ts";

const NOT_SENT = "Your message wasn't sent. Try again.";

/** Why a message, or the conversation it starts, didn't reach the agent. */
export function describeSendError(error: unknown): string {
  if (!(error instanceof ApiError)) return "Your message wasn't sent. Check your connection and try again.";
  switch (error.response.status) {
    case 403:
      return "You don't have permission to chat in this workspace.";
    case 400:
    case 409:
      return errorDetail(error, NOT_SENT);
    default:
      return NOT_SENT;
  }
}

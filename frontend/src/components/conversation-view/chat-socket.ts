import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import type { ChatEvent } from "./turn-events.ts";

const api = new ApiClient(authenticationProviderInstance);
const WS_BASE = import.meta.env.VITE_WS_BASE;
const OPEN_TIMEOUT_MS = 2000;

/** Without a socket address, answers are asked for instead. */
export const canStream = Boolean(WS_BASE);

/** Resolves once the socket is open, or fails in time. A ticket opens one socket, so each try gets a new one. */
export async function openChatSocket(conversationId: number, onEvent: (event: ChatEvent) => void): Promise<WebSocket> {
  const deadline = AbortSignal.timeout(OPEN_TIMEOUT_MS);
  const ticket = await api.conversations().getWebSocketTicket(deadline);
  const socket = new WebSocket(`${WS_BASE}/ws/chat/${conversationId}/?ticket=${encodeURIComponent(ticket)}`);
  socket.onmessage = ({ data }: MessageEvent<string>) => onEvent(JSON.parse(data) as ChatEvent);

  return new Promise((resolve, reject) => {
    const giveUp = () => socket.close();
    deadline.addEventListener("abort", giveUp);
    socket.onopen = () => {
      deadline.removeEventListener("abort", giveUp);
      resolve(socket);
    };
    socket.onclose = () => reject(new Error("The chat socket didn't open"));
  });
}

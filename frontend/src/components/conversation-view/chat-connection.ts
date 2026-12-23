import { afterPause } from "@/lib/after-pause.ts";
import { ApiClient, type TaskHandle } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { canStream, openChatSocket } from "./chat-socket.ts";
import type { ChatEvent } from "./turn-events.ts";

const api = new ApiClient(authenticationProviderInstance);

const MAX_TRIES = 5;
const POLL_MS = 2000;
/** An open socket that is silent for this long may be dead, or may have lost the end of the answer. */
const QUIET_MS = 10_000;
/** The server lets a conversation go after as long, in case its worker died. */
const GIVE_UP_MS = 600_000;

/** "lost" when the server can't be reached at all: `resume` starts over. */
export type ConnectionState = "ok" | "reconnecting" | "lost";

export interface ConnectionHandlers {
  onEvent: (event: ChatEvent) => void;
  /** Events may have been missed. */
  onGap: () => void;
  onStateChange: (state: ConnectionState) => void;
  /** The server is done, and no event said so. Null when there is no answer. Rejects when it can't be loaded. */
  onDone: (answerId: number | null) => Promise<void>;
  onGiveUp: () => void;
}

/** Brings the answer to a message: over the socket while there is one, by asking for it while there isn't. */
export class ChatConnection {
  private socket: WebSocket | null = null;
  private task: TaskHandle | null = null;
  private isClosed = false;
  private lastSignAt = 0;
  private wake = () => {};

  constructor(private readonly conversationId: number, private readonly handlers: ConnectionHandlers) {}

  /** Never rejects: without a socket the answer is asked for. */
  async open(): Promise<void> {
    this.isClosed = false;
    if (!canStream || this.socket) return;
    try {
      const socket = await openChatSocket(this.conversationId, (event) => {
        this.lastSignAt = performance.now();
        this.handlers.onEvent(event);
      });
      if (this.isClosed) {
        socket.close();
        return;
      }
      this.socket = socket;
      socket.onclose = () => {
        if (this.socket !== socket) return;
        this.socket = null;
        this.wake();
      };
    } catch {
      return;
    }
  }

  /** Watches over an answer until it is here, `stop` is called, or the server can't be reached. */
  async follow(task: TaskHandle): Promise<void> {
    if (this.isClosed) return;
    this.task = task;
    this.lastSignAt = performance.now();
    let socketTries = 0;
    let failures = 0;
    const isStreaming = () => task.streaming && this.socket !== null;
    const canReopen = () => canStream && task.streaming && !this.socket && socketTries < MAX_TRIES;

    for (let isFirst = true; ; isFirst = false) {
      if (failures > 0) await this.pause(1000 * 2 ** (failures - 1));
      else if (isStreaming()) await this.pause(QUIET_MS);
      else if (!isFirst) await this.pause(POLL_MS);
      if (this.task !== task) return;

      if (isStreaming() && this.silentMs() < QUIET_MS) continue;

      if (canReopen()) {
        socketTries += 1;
        this.handlers.onGap();
        this.handlers.onStateChange("reconnecting");
        await this.open();
      }

      try {
        const isDone = await this.checkWhetherDone(task);
        if (isDone || this.task !== task) return;
        if (this.silentMs() > GIVE_UP_MS) {
          this.stop();
          this.handlers.onGiveUp();
          return;
        }
        failures = 0;
        if (!canReopen()) this.handlers.onStateChange("ok");
      } catch {
        if (this.task !== task) return;
        this.closeSocket();
        failures += 1;
        this.handlers.onStateChange(failures < MAX_TRIES ? "reconnecting" : "lost");
        if (failures === MAX_TRIES) return;
      }
    }
  }

  resume(): void {
    if (!this.task) return;
    this.handlers.onStateChange("reconnecting");
    void this.follow(this.task);
  }

  /** The answer is here. The socket stays open for the next one. */
  stop(): void {
    this.task = null;
    this.wake();
  }

  close(): void {
    this.isClosed = true;
    this.stop();
    this.closeSocket();
  }

  private async checkWhetherDone(task: TaskHandle): Promise<boolean> {
    const { status, result } = await api.conversations().getTaskStatus(task);
    if (this.task !== task || (status !== "SUCCESS" && status !== "FAILURE")) return false;
    await this.handlers.onDone(status === "SUCCESS" ? result?.message_id ?? null : null);
    this.stop();
    return true;
  }

  private silentMs(): number {
    return performance.now() - this.lastSignAt;
  }

  private closeSocket(): void {
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  /** Ends early when the socket drops or the answer arrives. Lasts as long as the tab is hidden. */
  private pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const cancel = afterPause(resolve, ms);
      this.wake = () => {
        cancel();
        resolve();
      };
    });
  }
}

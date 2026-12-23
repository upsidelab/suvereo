import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import type { AgenticExecutionStep, Conversation } from "@/lib/types.ts";
import { ChatConnection, type ConnectionState } from "./chat-connection.ts";
import { canStream } from "./chat-socket.ts";
import { toChatFile } from "./chat-files.ts";
import type { OutgoingMessage, UnsentMessage } from "./outgoing-message.ts";
import { describeSendError } from "./send-error.ts";
import { withRunSteps } from "./run-turns.ts";
import { turnsFromHistory } from "./turn-history.ts";
import { applyEvent, type ChatEvent } from "./turn-events.ts";
import { completeTurn, cutTurn, failTurn, isRunning, startTurn, type Turn } from "./turns.ts";

const api = new ApiClient(authenticationProviderInstance);

const NO_ANSWER = "The agent couldn't answer. Send your message again.";
const NO_SIGN = "No answer arrived. Load this page again in a while to check, or send your message again.";

export interface ChatState {
  loading: "pending" | "done" | "failed" | "not-found";
  conversation: Conversation | null;
  turns: Turn[];
  connection: ConnectionState;
  unsent: UnsentMessage | null;
}

export interface ChatEvents {
  /** Nobody looks at the chat and no answer is on its way. */
  onIdle: (chat: Chat) => void;
  /** The server has something new: a message, or the end of an answer. */
  onActivity: () => void;
}

/**
 * A conversation as this tab knows it. It outlives its page while an answer is on its way, so that
 * coming back finds the answer where it is, and it never touches another conversation.
 */
export class Chat {
  private state: ChatState = { loading: "pending", conversation: null, turns: [], connection: "ok", unsent: null };
  private readonly listeners = new Set<() => void>();
  private hasGap = false;
  private readonly connection: ChatConnection;

  constructor(private readonly id: number, private readonly events: ChatEvents) {
    this.connection = new ChatConnection(id, {
      onEvent: this.receive,
      onGap: () => {
        this.hasGap = true;
        this.changeLastTurn(cutTurn);
      },
      onStateChange: (connection) => this.update({ connection }),
      onDone: (answerId) => this.takeSavedAnswer(answerId),
      onGiveUp: () => this.endTurn((turn) => ({ ...turn, notice: NO_SIGN, progress: null })),
    });
  }

  getState = (): ChatState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      this.leaveIfIdle();
    };
  };

  load = async (): Promise<void> => {
    const { conversation: known, turns } = this.state;
    const wasAnswering = this.isAnswering();
    if (known && wasAnswering) return;
    if (!known) this.update({ loading: "pending" });
    try {
      const conversation = await api.conversations().getConversation(this.id);
      const history = withRunSteps(turnsFromHistory(conversation.history), await getRunSteps(conversation));
      // A message sent in the meantime isn't in what was asked for before it.
      const isCurrent = !wasAnswering && this.state.turns === turns;
      this.update({ loading: "done", conversation, turns: isCurrent ? history : this.state.turns });
    } catch (error) {
      if (error instanceof ApiError && [403, 404].includes(error.response.status)) {
        this.update({ loading: "not-found" });
      } else if (!known) {
        this.update({ loading: "failed" });
      }
    }
  };

  send = async (dataSetId: number, message: OutgoingMessage): Promise<void> => {
    if (this.isAnswering()) return;
    const fileIds = message.files.flatMap(({ fileId }) => fileId ?? []);
    const attachments = message.files.map(({ file }) => toChatFile(file.name, null));
    const newTurn = startTurn(message.text, attachments);
    const { key } = newTurn;
    this.hasGap = false;
    this.update({ turns: [...this.state.turns, newTurn], connection: "ok", unsent: null });

    await this.connection.open();
    try {
      const task = await api.conversations().sendMessage(this.id, dataSetId, message.text, canStream, fileIds);
      this.changeTurn(key, (turn) => ({
        ...turn,
        attachments: attachments.map((file, index) => ({ ...file, id: fileIds[index] })),
      }));
      this.events.onActivity();
      if (this.isAnswering(key)) void this.connection.follow(task);
    } catch (error) {
      // Only the reply to the message was lost: its answer is already here.
      if (!(error instanceof ApiError) && !this.isAnswering(key)) return;
      this.update({
        turns: this.state.turns.filter((turn) => turn.key !== key),
        unsent: { message, reason: describeSendError(error) },
      });
      this.leaveIfIdle();
    }
  };

  forgetUnsent = (): void => {
    if (this.state.unsent) this.update({ unsent: null });
  };

  reconnect = (): void => this.connection.resume();

  close(): void {
    this.connection.close();
  }

  private readonly receive = (event: ChatEvent): void => {
    if (!this.isAnswering()) return;
    const change = (turn: Turn) => applyEvent(turn, event);
    if (event.event !== "message_id" && event.event !== "error") {
      this.changeLastTurn(change);
      return;
    }
    this.endTurn(change);
    if (this.hasGap) void this.takeMissedParts();
  };

  private async takeSavedAnswer(answerId: number | null): Promise<void> {
    const { key } = this.lastTurn()!;
    const saved = await this.loadSavedTurn(answerId);
    if (!this.isAnswering(key)) return;
    this.endTurn((turn) => (saved ? completeTurn(turn, saved) : failTurn(turn, NO_ANSWER)));
  }

  private async takeMissedParts(): Promise<void> {
    const { key, answerId } = this.lastTurn()!;
    const saved = await this.loadSavedTurn(answerId).catch(() => undefined);
    if (saved) this.changeTurn(key, (turn) => completeTurn(turn, saved));
  }

  /** The turn with this answer: another tab may have added later ones. A failed turn can be saved after the news of it. */
  private async loadSavedTurn(answerId: number | null): Promise<Turn | undefined> {
    const { turns } = this.state;
    const conversation = await api.conversations().getConversation(this.id);
    const saved = turnsFromHistory(conversation.history);
    if (answerId !== null) return saved.find((turn) => turn.answerId === answerId);
    const last = saved[saved.length - 1];
    return saved.length >= turns.length && last?.notice ? last : undefined;
  }

  private lastTurn(): Turn | undefined {
    return this.state.turns[this.state.turns.length - 1];
  }

  private isAnswering(key?: number): boolean {
    const last = this.lastTurn();
    return isRunning(last) && (key === undefined || last?.key === key);
  }

  private endTurn(change: (turn: Turn) => Turn): void {
    this.connection.stop();
    this.changeLastTurn(change);
    this.update({ connection: "ok" });
    this.events.onActivity();
    this.leaveIfIdle();
  }

  private changeLastTurn(change: (turn: Turn) => Turn): void {
    const last = this.lastTurn();
    if (last) this.changeTurn(last.key, change);
  }

  private changeTurn(key: number, change: (turn: Turn) => Turn): void {
    this.update({ turns: this.state.turns.map((turn) => (turn.key === key ? change(turn) : turn)) });
  }

  private update(change: Partial<ChatState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private leaveIfIdle(): void {
    if (this.listeners.size === 0 && !this.isAnswering() && !this.state.unsent) this.events.onIdle(this);
  }
}

/** Someone who can't open the run reads the words alone. */
async function getRunSteps({ agentic_execution_id: runId }: Conversation): Promise<AgenticExecutionStep[]> {
  if (runId === null) return [];
  return api.agenticExecutions().get(runId).then(({ steps }) => steps, () => []);
}

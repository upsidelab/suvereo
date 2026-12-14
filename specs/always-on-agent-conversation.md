# Always-On Agent Conversation

**Status:** Draft (temporary; fold into `always-on-agents.md` once implemented)

How the UI shows an instance's conversation and lets the owner talk to it. Builds on the instance conversation, events and `user.message` from [always-on-agents.md](always-on-agents.md).

## Model

The chat is compiled in the frontend from the instance's events and their turns. The server exposes generic event and turn data; it has no notion of a transcript and does not stream the chat.

- **No streaming.** Replies are not streamed to the UI. The chat polls.
- **No turn modes.** Event types have no silent/conversational setting, and core adds no markers or prompt text for it. Every event runs the same way; what the UI shows is decided by the frontend from the event type.
- **Rendering is the frontend's call.** It knows the `user.message` contract and renders those events as chat bubbles. Every other event is not rendered individually; consecutive runs of them collapse into one row, e.g. "Processed 5 events".
- **Other interfaces** (Slack and similar) get their reply through the agent's outbound tool, as before.

## `user.message` contract

The UI relies on it. An event type with `TYPE == "user.message"` must accept an input with a `text` string; the registry rejects it otherwise. A subclass of `UserMessageEventType` already satisfies this.

## Data

The frontend builds the history in three steps:

1. **Events:** the instance's events list, lightweight fields only (id, type, status, input, created_at), filterable by type. Ordered by creation time, not by when the turn ran: a higher-priority event may be processed first, but the chat reads in the order things were sent.
2. **Turns:** a turns endpoint for the instance, taking `event_ids` or an `event_type` filter. The chat requests the turns of all `user.message` events in one call. A turn item is `{id, event_id, status, error, started_at, finished_at, reply}`, where `reply` is the text of the turn's last AI message, or null.
3. **Compile:** a `user.message` event becomes the user's bubble (`input.text`) followed by the `reply` of its last finished turn. Runs of other events between them become one summary row.

The turn item carries no tool calls, intermediate steps or validation feedback. Those stay on the event's detail in the events page (audit).

## Polling

While the instance has an event that is pending or in progress, the chat refetches events and turns every few seconds; otherwise it does not poll. Finished turns never change, so the client caches them and refetches only the turns of unfinished events. After posting a message the chat refetches immediately.

## UI rules

- **Page:** the conversation has its own page, linked from the instance detail ("Open conversation"). It is built from the regular conversation components (`ChatWindow`, `MessageBubble`, `MessageBubbleTyping`, `MessageError`) so it looks the same as a regular chat, but is driven by the events and turns endpoints.
- **Transcript:** available when the definition accepts `user.message`. Readable by the owner and by holders of View all.
- **Composer:** only for the owner, when `user.message` is accepted and the instance is not stopped. View-all holders cannot push events. A paused instance still accepts messages; they queue.
- **Message states:** a `user.message` whose event is pending shows as queued; in progress, as processing. A failed event shows the turn's error under the bubble.
- **Sending:** no optimistic bubble. The post returns the event; the immediate refetch shows it as queued.
- **Audit:** the prompt as the LLM saw it, tool calls and validation feedback are on the event's detail in the events page, not in the chat.

## Server changes

- Remove `TURN_MODE` and the streamed-reply path of conversational turns (`announce_reply`); event types and definitions lose the setting.
- Turns endpoint for an instance, as above.
- Type filter on the events list.
- Instance endpoints readable by the owner and View all; the instance conversation is not served over the conversation WebSocket.

## Open

- **Summary row detail:** whether it can be expanded to list the events it covers. Start with a plain count.
- **Display of other events:** whether a future event type needs its own card in the chat. Start with none.

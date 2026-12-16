# Always-On Agents

**Status:** Draft

An always-on agent is a long-lived agent woken by events instead of user messages. It acts through tools and contacts a human only when something needs attention.

## Model

- **Always-on agent** — an `Agent` whose type offers an always-on definition. The agent holds prompt, tools and config; the definition adds the event types it accepts and its initial timers.
- **Always-on agent instance** — one running copy of an always-on agent. It owns a conversation, an inbox, timers and a list of owners, and can be paused or terminated. One agent serves many instances at once, for many users, and a user can run several instances of the same agent. An instance has one or more owners: users or service accounts. The one who starts it is its first owner and is recorded as its creator. Starting an instance takes the definition key and nothing else, as an agentic execution takes its `execution_key`; anything else it needs arrives later as events.

An instance has no config of its own; two setups that need different settings are two agents. How an instance knows and keeps its goal is up to the agent's developer. Edits to the agent apply to running instances from their next turn; initial timers apply only to instances started afterwards. Deleting the agent terminates its instances.

## Design

```
 producers          inbox (per instance)     turn
 user message ┐
 timer        ├──▶  priority, then FIFO ──▶  tool-calling loop ──▶ end of turn
 events API   ┘     (one turn at a time)     outbound tools when needed
```

### Agent type

Always-on is not an agent type. It is a definition an agent plugin offers on top of an ordinary agent, following the agentic-execution pattern. The agent stays a regular `BaseAgent` subclass with `get_answer`, so `BaseAgent` remains the single base for every mode (chat, execution, always-on).

A definition (`BaseAlwaysOnAgentDefinition` in `suvereo-common`, registered in `AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS`) declares:
- `ALWAYS_ON_AGENT_KEY` and `AGENT_KEY`: the agent it runs, like `EXECUTION_KEY` and `AGENT_KEY` on an execution definition;
- `ACCEPTED_EVENT_TYPES`: a list of event type classes, like `VALIDATORS` on an execution definition;
- initial timers;
- optionally a turn prompt and tools, applied through `AgentConfigOverrides`.

The turn runner builds the agent the way executions do. A turn is a plain, non-streamed `get_answer` on the instance conversation with the overrides applied. An agent with a definition remains usable for regular conversations; only instance conversations reject direct user messages.

### Permissions

What it can do is bounded by the tools the developer gives it, because it mostly acts on external systems and vertical data that internal permissions do not cover. Ownership gives scope and data-set permissions give reach.

Owners are equals: any owner can see the instance, push events to it and, with the permissions below, control it and change who owns it. The creator is an owner like any other, so an instance outlives the account that started it: another owner takes over, and an administrator can step in through Manage all. Holding a row is not enough on its own; each action needs the matching permission, so an integration's service account can own an instance and push to it without being able to pause it or add owners.

Roles govern the people around an instance, through data-set permissions:
- **Create** instances. Requires Push events and Manage.
- **Push events:** an owner needs it to push events, checked against their own current permission whenever an event enters the inbox through the Events API. Revoking it stops that account's pushes everywhere and leaves its ownership in place, inert. An owner added without it stays inert until it is granted.
- **Manage:** an owner needs it to pause, resume and terminate the instance and to add and remove owners. Without it an owner can still push and see.
- **View all:** read the activity and audit of every instance in the data set.
- **Manage all:** pause, resume and terminate any instance in the data set, and add and remove its owners, without being one. It is how an instance with no owner left is taken over. Pushed events record who pushed them, so adding an owner never lets anyone push in another's name.

### Reused

`Conversation`, `Message`, `PersistentChatHistory`, the builder, `BaseMemoryCompactor`, Celery.

### Data model

```
Agent 1──* Instance 1──1 Conversation 1──* Message
              │                               │ *
              ├──* Event 1──* Turn 1──────────┘
              ├──* Timer   ──fires──▶ Event
              ├──* Owner ──▶ User (user or service account)
              └── created by: User
```

- **Instance:** agent, always-on definition key, creator, conversation, status (running, paused, terminated).
- **Event:** an inbox entry with the fields listed under Inbox, plus the user or service account that pushed it, if any.
- **Turn:** one attempt at processing an event: status and error. Its messages link back to it, and the audit is read from them.
- **Timer:** schedule (one-shot or recurring), next fire time, input, priority.
- **Owner:** instance, user (or service account), who added it and when. One row per pair. Starting an instance adds its creator.

`Message` gains the `EVENT` type and an optional link to its turn. Event types are code, not rows.

### Conversation

Each instance has one conversation for its whole lifetime, and compaction keeps it bounded. Events are stored as a new `EVENT` message type.

### Inbox

- **Event fields:** type, input, priority, status and attempts; hardening (step 8) adds source, idempotency key and origin.
- **Ordering:** by priority, then FIFO. Producers set the priority, with a default per event type. A running turn is not interrupted; a higher-priority event is taken next.
- **Waking:** the inbox owns the mechanism: pushing an event schedules a Celery task. The task takes a per-instance lock, claims the next event atomically and runs one turn for it, so one event is one task. After releasing the lock it wakes the instance again if events are pending. The task has a time limit, which is the maximum duration of a turn (a setting); the lock outlives it, so turns never overlap. A turn that exceeds the limit fails like any other.
- **Delivery:** configured per event type as *at-most-once*, or *at-least-once* with N retries and then a dead letter. 

### Event types

An event type is a `BaseAlwaysOnEventType` subclass that a definition lists in `ACCEPTED_EVENT_TYPES`. It declares:
- **Input type:** validated at ingest; invalid events are rejected.
- **Defaults:** priority and delivery mode.
- **Turn prompt (optional):** instructions given to the LLM alongside the event.
- **Turn validators (optional):** rules checked after the turn, e.g. "must call an outbound tool", or "produced a non-empty reply". A failed rule is fed back to the agent and the turn retries, following the validator pattern of agentic execution.

Core ships a base set (user message, timer) that a definition lists like any other class. Plugins add their own, e.g. integration adapters. Events of types the definition does not list are rejected at ingest. Chat is not a special case: core ships `user.message`, a conversational event type with high default priority.

### Routing

An event is addressed to an instance's inbox. Only its owners push to it.

1. **Events API** — an owner posts an event envelope (example input):
   ```
   POST /api/always-on-agent-instances/{instance_id}/events
   Authorization: Bearer ...
   {
     "source": "shopify",
     "type": "order.created",
     "priority": "normal",
     "idempotency_key": "shopify:order:4521:created",
     "input": { "order_id": 4521, "total": 1299.00, "status": "pending" }
   }
   ```

Every owner posts to the same endpoint, and the event records who pushed it. External systems push as a service account that is an owner of the instance, authenticated with its API key.

### Owners

An instance belongs to its owners, who are users or service accounts and equal in what they may do. The creator is the first owner. Owners add and remove owners, so ownership outlives whoever started the instance, and Manage all is the way back in when none is left.

Adding an owner requires being allowed to see that account, through View users or View service accounts. Those are global permissions, so a Manage holder with data-set roles alone can remove owners but not add any, and the UI says so. Groups cannot own an instance (see extensions).

### Timers

Timers are DB rows owned by an instance. A fired timer becomes an inbox event. Firing is based on Celery beat; the exact mechanism will be investigated during implementation. A timer is one-shot or recurring, and has an input and a priority. Like any producer, it is subject to the owner's Push events permission; how blocked firings are handled is decided at implementation. Agent config can define timers that every new instance starts with, and instances set their own through tools (`set_timer`, `cancel_timer`).

### Failed turns

A failed turn stays in history in full: its tool calls, results and the error. A retry is a new turn appended after it, so the agent sees the earlier attempt.

### Recovery

A turn can be abandoned: the worker is killed (hard time limit, out of memory, deploy), the broker loses a task, or something fails between claiming an event and finishing it. The event then stays `in_progress` and the instance is not woken for the events behind it. A periodic Celery beat task recovers both:
- **Stuck events:** an event in `in_progress` for longer than the hard time limit plus a margin, with no lock held, is marked `failed`, or re-queued according to its delivery mode. Its age is read from the event's `updated_at`, set when it is claimed.
- **Stalled inboxes:** a running instance with pending events and no lock is woken.

The time limit and the lock's ownership token keep a live turn from being overlapped; recovery handles the turns that never finish.

### Event rendering

Every event runs the same way: same inbox, lock and turn pipeline, on the instance's conversation, with the agent's tools. Replies are not streamed. A turn's final AI message is its `reply`, read from the turns endpoint.

The definition's `render_event` renders an event as the message the model reads: by default the event type's `event_prompt(input)`. Core adds no markers or system-prompt text about how to treat events; telling the agent which events are silent and which are conversational is the agent developer's job, in the system prompt and, if wanted, by overriding `render_event`.

Most events are not answered to anyone, so the agent reaches humans through an outbound tool. The channel varies per agent (email, Slack, webhook, an in-app notification), and each agent's developer provides the tool. Core ships no outbound tool and no notification system; the docs describe the recommended practice of one outbound tool per agent, with a notification as an example.

A `user.message` waits for the running turn to finish and is taken next by priority; it does not interrupt (see Preemption). While waiting, its event status is queued. The agent can still call tools, so "stop watching X" or "check Y now" works from chat. How the UI builds the chat from events and turns is in [always-on-agent-conversation.md](always-on-agent-conversation.md).

Instance conversations accept no direct user messages and are not served by `get_answer`; the only way to talk to an instance is `user.message`.

### Compaction

Compaction stays overridable, and changes from today's `LLMMemoryCompactor` as follows:
- **Trigger:** context pressure in tokens, instead of 10 human messages.
- **Durable memory:** what survives compaction (goal, commitments, external state) is up to each agent, through its system prompt, tools or compactor.
- **Noise:** it drops noise events and truncates old tool outputs.
- **Scheduling:** it runs between turns, under the instance's lock.

### Autonomy controls

- **Pause:** per instance, reversible. While paused, events and timer firings still queue but the instance is not woken. The instance records who paused it. Anyone allowed to control the instance can resume it; to keep an account from resuming it, revoke its Manage permission.
- **Terminate:** per instance, final. Pending events are dropped, timers cancelled, and the inbox rejects new events. History stays readable. A terminated instance cannot be restarted; a new instance is started instead.
- Neither pause nor terminate interrupts a running turn; it finishes first.
- **Origin tagging:** events caused by the instance's own actions are tagged, so self-trigger loops can be dropped or deprioritized. One example is a tool updating a ticket, which sends an event back to the instance.
- **Audit:** each turn records which events it consumed, and which tools it called, outbound ones included.

### UI

- **Visibility:** the section is shown to whoever holds at least one of Create, Push events, Manage or View all on the data set. Ownership is not looked up for this: an owner left with none of them has nothing to do there.
- **Instance list:** status, agent, definition, who started it and when. It shows active instances (running and paused) by default; the status filter also offers all statuses and each status on its own. Each row has a chat button, and a Manage icon for those who can manage that instance. Starting an instance is from the list.
- **Instance page:** the lifecycle status, who started it, when, the owners (shown to owners and View all holders), the accepted event types, and the event counts per status, with the same colors as the events queue. Buttons lead to the chat, the events queue and, for those who can manage the instance, the Manage dialog.
- **Manage dialog**, shared by the list and the instance page, with two tabs:
  - **Owners:** the owners, with a picker of users and service accounts to add more. What the picker offers follows the caller's View users and View service accounts.
  - **Lifecycle:** pause, resume and terminate, with a confirmation for terminate.
- **Instance activity:** turns with their consumed events, tool calls, outbound calls and failures, built on the audit. Owners also get a chat box that posts `user.message` events, with a queued state while the event waits; the chat polls instead of streaming.
- Instance conversations are hidden from the conversation list, like agentic executions.

## Naming

Undecided; to be settled with marketing. The spec uses **always-on agent instance** as a working name.

The running instance needs its own noun, next to conversation (interactive) and agentic execution (bounded batch run). Each candidate names the definition and the instance as a pair, since one term cannot cover both ("configure the always-on agent": the definition or one instance?).

| Definition | Instance | Reads as | Concern |
|------------|----------|----------|---------|
| Always-on agent | Always-on agent instance | "Configure the always-on agent." "Start an always-on agent instance." | Long; "instance" is technical |
| Always-on agent definition | Always-on agent | "Configure the always-on agent definition." "Start an always-on agent." | Elsewhere "agent" is the configured definition; here it would be the running copy |
| Always-on agent | Assignment | "Configure the always-on agent." "Start an assignment." | Less obviously tied to agents |

## Implementation plan

Delivered in vertical slices, grouped into phases. Each phase ends with a checkpoint that validates the approach before building further.

### Phase 1: Core loop

1. **Walking skeleton:** always-on definition, instance, inbox and turn runner. Events enter through the Events API only; an event type is just a string key.
2. **Event types and outbound tool:**
   - **Event types:** event type classes, listed in the definition's `ACCEPTED_EVENT_TYPES`, replace the string keys: input type validated at ingest, default priority, turn prompt and turn validators. Core ships `user.message`.
   - **User messages:** `user.message` with its reply read from the turn.
   - **Failures:** failed turns and retries.

   Until this step, instance conversations reject direct user messages.

*Checkpoint:* an event posted through the API wakes an instance, which acts through its tools; a `user.message` gets a reply.

### Phase 2: Visibility and control

3. **Minimal UI:** instance list, start, activity view.
4. **Autonomy controls and permissions:** pause, terminate, owners, data-set permissions.

*Checkpoint:* instances can be started, watched, paused and terminated from the UI, with permissions enforced.

### Phase 3: Event sources

5. **Timers:** firing, `set_timer` / `cancel_timer`, initial timers from agent config.
6. **Owners:** owners add and remove other users and service accounts; UI management.

*Checkpoint:* an instance runs on its own from schedules and events pushed by others.

### Phase 4: Long-running readiness

7. **Compaction:** token-pressure trigger, noise dropping, between-turn scheduling.
8. **Hardening:** recovery of abandoned turns and stalled inboxes, delivery modes and dead letters, event source, idempotency (key), origin tagging.

*Checkpoint:* an instance survives days of mixed timer and pushed-event traffic, including failures, killed workers and self-trigger loops.

### Phase 5: Release

9. **Docs and `AGENTS.md` updates.** The docs cover how an agent reaches users, with a notification tool as an example.
10. **ADR:** record the design decisions behind always-on agents.

## Next steps / extensions

- Open instances: an instance is private (only its owners post events) or open (any user with the data-set permission to post to always-on agents can post).
- Group owners: a group as an owner, so membership decides who owns the instance. Left out because membership changes would silently change who can push or manage.
- Reassigning the instance's conversation to another owner.
- Per-turn history compaction (opt-in): a finished turn is collapsed into one line instead of its full tool calls and results, e.g. "event X failed: tool `y` errored with arguments `z`".
- Batching: several pending events processed in one turn, to cut cost on bursty sources.
- Preemption: events of the most critical priority interrupt a running turn instead of waiting for the next one.
- Budgets and rate limits (deferred; the pause switch is the only cost control for now).
- Non-LLM event handlers.
- Multi-agent: instances posting events to other instances' inboxes, and orchestration beyond that.

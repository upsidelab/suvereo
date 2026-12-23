# UI revamp v1

**Status:** Draft, for review by the team.

The panel gets a new visual language, a new shell and redesigned screens. This spec says what v1 contains, where each part goes in the code, and how it reaches the team: draft pull requests by feature, made of commits that can be reviewed, skipped or rewritten one at a time.

## Sources

- Figma file `5tbBHCXCCEiE2Ymx4pKEt4`, page "13 · Screens", screen tree `307:5094`. Every screen has margin notes. A note tagged `Optional` with `Backend N` needs backend row N. A note tagged `UI only` needs frontend work alone.
- The board "Backend changes · for developers" (`417:12662`) on the same page: rows 1–55, each with a Release value.
- The review of 9 Dec 2026 on those notes: "Let's do it" means v1, "v2" means after v1. This spec follows it, with the changes agreed on 14 Dec (rows 32, 34, 38, 47).
- Tokens on page "11 · Foundations", components on page "12 · Components".

## Goals

- Ship every redesigned screen on page 13, in light and dark themes.
- Fill the gaps that the screens expose with small, separate backend changes.
- Keep the code as the team writes it: the same structure, the conventions in `AGENTS.md`, `server/AGENTS.md` and `frontend/AGENTS.md`, and the same checks.

## Non-goals

- Anything marked v2 (see [Out of v1](#out-of-v1)).
- The clickable demo (mock API, demo panel, presets). It never comes to `ui-revamp`.

## Releases

v1 lands in three steps. Each step works on its own. A screen shows an Optional part only when the backend for that part is in.

| Release | Frontend | Backend |
|---|---|---|
| v1.0 | Foundations, shell, every screen, including Always-On Agents after its design pass | Read-only fields, filters, searches and small guards (commits B0–B30) |
| v1.1 | The parts that wait for v1.1 backend | Integration sync state, upload failures, stuck runs, the Plugins page, chat runtime (Stop, step labels, feedback, retry), "Workspace" wording |
| v1.2 | Entity descriptions, icons, search, one record; agent type descriptions | `suvereo-common` 1.1.0: additive contract fields |

The aim for v1.0 is about a week, but the review of each commit sets the pace, not the date.

## Principles

1. Backend and frontend never share a commit. A backend developer can skip, revert or rewrite any one backend commit. The frontend commit that reads a new field names its row.
2. One backend row per commit, with its tests and an API note in the commit body. Two rows share a commit only when they change the same serializer (noted below).
3. Frontend lands in layers: foundations, shared components, shell, then screens by area. A screen commit touches one area.
4. An Optional part whose backend is not in yet is absent from the code. It is not stubbed and not behind a flag.
5. Reuse before creating (`frontend/AGENTS.md`): extend `components/util/` and `components/ui/`; no one-off styles.
6. Each commit passes its checks and gets a code review before the next one starts.

## Frontend

### Foundations (F1)

- **Tokens.** `src/styles/tokens.css` holds the design tokens for light and dark, switched by `[data-theme]` on `<html>`. The file is generated from the design token source and is not edited by hand. `tailwind.config.js` maps the tokens (colours, type scale, radii, shadows, motion). `src/index.css` points the shadcn CSS variables at the tokens.
- **Fonts.** Geist and Geist Mono from `@fontsource-variable/*`. Questrial only on sign-in and first run.
- **Theme.** Light, Dark or System, kept per browser in `localStorage` and applied before the first paint.
- **Sweep.** The `components/ui/*` primitives get the new styles. Raw palette classes (`gray-*`, `white`, `slate-*`, and the Always-On `status-styles.ts`) become tokens. After the sweep, no raw palette class remains outside `components/ui/`.

**New packages.** `frontend/AGENTS.md` says "do not add new UI libraries". These are shadcn's own parts, added with the shadcn CLI into `components/ui/`. The team agrees to them in the review of F1 and F2.

| Package | For |
|---|---|
| `sonner` | Toasts (`ui/sonner.tsx`, one `<Toaster />` in `main.tsx`) |
| `@radix-ui/react-tabs` | Tabs on the Agent page, Settings, Roles and Integrations. Replaces the hand-made tabs in `roles/roles-tabs.tsx` |
| none (shadcn source only) | `ui/breadcrumb.tsx`, `ui/badge.tsx`, `ui/card.tsx` |
| `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, `@fontsource/questrial` | Fonts |

### Shared components (F2)

All shared components live in `components/util/`.

| Component | Change |
|---|---|
| `PageMain`, `PageHeading` | Changed. Content is centred at the token width. The heading is an h1 with a description and an actions slot, and has no separator. Every page picks this up. |
| `EmptyState` | Extended with an icon or illustration, a title, a line of text and one action. |
| `Illustration` | New. Shows a light and dark image pair. |
| `Logo` | New. Inline SVG coloured by tokens. It replaces `assets/logo*.svg` and `logo.png`. |
| `PersonAvatar`, `lib/people.ts` | New. Shows "First Last" with the email under it, and falls back to the email when there is no name. |
| `StatusIndicator`, `ui/badge.tsx` | New, as named in Figma. `StatusIndicator` shows a state as a dot and a word, with an optional detail line: runs and Always-On instances and events now, integrations and people when their screens are rebuilt. `Badge` is a short tinted tag (a type, a role, a count) in six tones. Each feature maps its statuses to a tone and a label. They replace `agentic-executions/execution-status-badge.tsx`, `always-on-agents/status-badges.tsx` and the integration type chip. |
| `PaginatedTable` | Shows "1–25 of 230". When `?page=` is past the last page, it shows a notice that links to page 1. |
| `ConfirmDialog` | New, generalised from `agents-table/delete-confirmation-modal.tsx`. It has a "type the name" variant (delete workspace) and shows the error inside the dialog. It replaces that modal, `roles/revoke-confirm-dialog.tsx`, `data-sets/delete-data-set-modal.tsx` and `always-on-agents/terminate-confirmation-modal.tsx`; `frontend/AGENTS.md` then points at `ConfirmDialog`. |
| Toasts | `toast.success()` after a save or an action. Errors stay inline, in the form or dialog. |

### Assets

- `public/` holds only files that `index.html` links (favicons).
- Files that components import go under `src/assets/`, grouped by purpose: `brand/`, `auth/` (sign-in backgrounds, WebP) and `illustrations/<scene>.png` with `<scene>-dark.png`.
- `src/assets/logo*.{svg,png}` are deleted when `Logo` lands.

### Shell (F3)

- **`App.tsx`.** A grey canvas with the page in a white inset panel. The `TopBar` carries breadcrumbs (for example "Instance / People / Groups / Support team"). There is no search bar in v1.
- **Sidebar** (`components/navigation/main-sidebar.tsx`). Every item shows only with the permission that its route needs.
  - **Header:** the workspace switcher. The current workspace comes first, the list has a search field, and a link goes to Workspaces.
  - **Main group:** Agents (the workspace home), Chat, Conversations, Agentic executions, then "Always-on agents". F3 carries over `main`'s item with its current pages; the Always-On Agents batch adds the visibility rule and the new pages.
  - **Configure:** Integrations, Settings.
  - **Data:** one item per entity type. Every item uses the Layers icon until v1.2 adds icons.
  - **Instance** (a collapsible group at the bottom): Workspaces, People, Roles, and Plugins (v1.1).
  - **Footer:** Help & docs, and the account menu (name and roles; Profile, Change password, Theme, Log out).
- **Home.** `/` opens the last workspace used (`lib/home.ts`), or the first one with a page the person can open. Within it, people who can converse but not change agents land on Chat. Everyone else lands on the first page their permissions open, in the sidebar's order: Agents, Chat, Conversations, Agentic executions, Always-on agents, Integrations, then the first list under Data, which every member of the workspace can read. The routes and the home rule share one list of permissions (`lib/permissions/pages.ts`). Without any workspace, people who can create one land on first run. Everyone else without a page to open in a workspace lands on the first Instance page they can see, or on "no access yet".

### Routes

Existing URLs stay. A renamed route redirects from its old URL. A tab that is its own page in the design gets a path segment (Agent settings). Any other tab uses `?tab=`, as `/roles` does today.

| Route | Screen | Note |
|---|---|---|
| `/` | Redirect to home | Changed |
| `/login`, `/onboarding`, `/no-data-sets` | Sign in, first run, no access yet | Existing |
| `/data-sets/:id/agents` | Agents (workspace home) | Existing |
| `/data-sets/:id/agents/:agentId` | Agent, Overview | New (D13). Needs `agent.view`, as does Settings |
| `/data-sets/:id/agents/:agentId/settings` | Agent, Settings | New. Replaces the edit modal; read-only without `agent.change`. Add agent stays a small dialog |
| `/data-sets/:id/chat/…` | Chat | Existing |
| `/data-sets/:id/conversations` | Conversations | Renamed from `/history`, which redirects |
| `/data-sets/:id/agentic-executions[/:executionId]` | Runs, Run | Existing. `?agent_id=&status=` |
| `/data-sets/:id/always-on-agents/…` | Always-On Agents | Existing |
| `/data-sets/:id/integrations` | Integrations | Existing. `?tab=tools` |
| `/data-sets/:id/entities/:slug` | Entity list, with a record in a side sheet (`?record=:pk`) | Existing |
| `/data-sets/:id/settings` | Settings, `?tab=general\|models\|access` | New. `/edit` and `/users` redirect |
| `/data-sets`, `/data-sets/new` | Workspaces | Existing. The list gets a guard: `data_set.add`, `change` or `delete` (D20) |
| `/users`, `/service-accounts`, `/groups` | People tabs | `/groups` is new; `/roles?tab=groups` redirects |
| `/users/:id`, `/service-accounts/:id`, `/groups/:id` | A person, a service account, a group | New. The group page replaces today's dialog |
| `/roles`, `/roles/global/:id`, `/roles/workspace/:id`, `/roles/admins` | Roles | Role pages are new and replace today's dialogs |
| `/plugins` | Plugins | New (v1.1) |
| `/oauth/complete` | OAuth popup result | Existing. Restyled, reads `outcome` (`connected`, `failed`, `expired`). Without `state` it was sent by a dead end: show the outcome, broadcast nothing, and stay open until closed |
| `*`, root `errorElement` | Not found, Error | Restyled. `/login`, `/onboarding` and `/oauth/complete` get an `errorElement` too |

### Screens by area

Each area is one commit, or a few commits, after F3. "Rows" lists the backend rows that an area reads, with the release in which each part appears.

**F4 · Sign in, first run, no access, new workspace**
- **Code:** `pages/login.tsx`, `components/login/`, `components/util/auth-layout.tsx`, `components/data-sets/first-run.tsx`, `components/data-sets/no-access.tsx` (moved out of `pages/no-data-sets.tsx`), `pages/onboarding/`, `components/data-sets/create-data-set-form.tsx`.
- **Changes:**
  - A split sign-in layout.
  - One "Add ready-made agents (N)" checkbox, with a "Show which" list of the agents (B26).
  - The model list has search (the searchable selector from #149).
  - After create, the person lands on the new workspace, on the page the home rule gives them (row 7, frontend only). That is Agents for most: `data_set.add` alone does not include `agent.view`.
  - "No access yet" names the contact (row 13).
- **Rows:** 13 (v1.0).

**F5 · Agents and the Agent page**
- **Code:** `components/agents-table/` (list, Add agent dialog), `components/get-started/` (the card) and `components/agent/` (header, `overview/`, `settings/`, and `type-settings/`, the form made from `config_schema`).
- **List changes:**
  - A Status column with last activity (row 38): "Last used 12 min ago" or "Not used yet". It doesn't say whether that was a conversation or a run, because the API doesn't. The type chip is gone from rows, and a row opens the agent's page.
  - Agents that no longer work come first. The server returns them to admins only. "Settings no longer valid" has a Fix link to Settings; "Not working" is for a type whose plugin isn't installed. Open Chat is off for both, with the reason in the menu.
  - "3 failed in a row" is not on the list in v1.0: the list has no per-agent run data without one request per agent (decision 11).
  - The API returns all agents at once, so the list has no pages. It shares them with the rest of the app (the application context), which asks again on each visit to the list and each time one enters the workspace.
- **Get started card:**
  - For people with `agent.add` or `agent.change`, above a list with at least one agent that works. Without one, nothing is asked for the card. Up to three steps: Connect integrations (`integration.add` and `integration.view`, and an installed integration type), Try it in Chat (`conversation.converse`), Give people access (`data_set_role.assign`).
  - A step is done when the workspace has an integration; when it has a conversation that the person can see; when someone else, who isn't a service account, has a role on the workspace, or a group with members has one.
  - Gone when every step is done, and with Hide. Both are remembered per person and workspace in the browser.
  - The list doesn't wait for the card longer than 300 ms. A card that comes later goes below the list, so the list doesn't move. When a step can't be read, there is no card.
- **Add agent:** type, name, and only the settings the type marks as required. One of them that takes null can stay empty, which sends null. The new agent's page opens after, unless the person has left.
- **Overview changes:**
  - The type sits in the header, with the agent's ID.
  - "3 agentic executions failed in a row", counted from the newest page of `GET agentic-executions?agent_id=`, the same request that fills the recent runs. Only `runtime_error` counts, runs that haven't ended are skipped, and any other result ends the row. "At least N" when the whole page failed and there are more. People who see only their own runs count only those, and the text says so.
  - Three recent runs, titled with their definition name (row 29), and three recent conversations, each with View all to the list filtered by the agent. The runs show when there are any, or when the agent has definitions.
  - "Start from the API" shows only with `agentic_execution.create`. It is hidden when the agent has no definitions; with several, a select picks the one for the example request. The example has the required fields only, with the schema's own examples and defaults, or placeholders.
- **Settings tab changes:**
  - Today's form moves here from `agent-form-modal.tsx`, which is gone. A value that nobody touched is sent back as it was stored, and so is a key that the schema doesn't know. When the server refuses such a key, the form says so and the next save leaves out only that one.
  - Tool sources show only when the workspace has tool-providing integrations or the agent has one selected. A selected one that can't be read stays until someone unticks it.
  - The stored config is checked against `config_schema` (required, basic type). An invalid field is named in an alert that goes to it, and marked. When the server says the settings are invalid and nothing is found, the alert says only that. When the type's plugin isn't installed, it says so, since saving can't help.
  - Leaving with unsaved changes asks first, also when signing out. While a save is running, leaving waits for it, and asks only when it fails.
  - Without `agent.change` the settings are shown as text.
- **Delete:** says that conversations and run history stay, and, for an agent that other systems may start, that their calls get an error.
- **Rows:** 38, 29, 27 (v1.0). Broken agents (14, 31) keep today's behaviour: only admins see them in the list.

**F6 · Chat**
- **Code:** `components/conversation-view/`, `components/message-feedback/`.
- **v1.0 changes:**
  - The new message layout, composer and attachment chips.
  - Recent conversations ordered by last activity (row 8, `?ordering=-last_activity_at`).
  - A step line built from today's `tool_call` event (the raw tool name, made readable). It stays after the first token.
  - A reconnect state (the frontend part of row 21). On a dropped socket, the client gets a new ticket, reconnects, polls `message-push-status` and loads the conversation again.
  - The socket opens before the message is posted. This fixes lost first tokens.
  - An execution's conversation is read-only and has "View run" (row 26).
  - Someone else's conversation is read-only: it shows the owner's name (row 45), has no rating or Retry, and links back to Conversations with the same filters.
- **v1.1 changes:** Stop (row 16), step labels (row 18), the thumbs feedback popover and the owner's feedback (row 20), Retry (row 21), and upload progress, failures and real file names (row 19).
- **Not in v1:** source chips (row 32), follow-ups (row 37), the question card (row 17).

**F7 · Conversations**
- **Code:** `components/conversations/`.
- **v1.0 changes:**
  - Mine · Everyone, newest activity first, and a count (row 8). The list asks for `?ordering=-last_activity_at`; the API's default order stays newest started first for today's frontend. The list has numbered pages, like the other lists, so activity can move a row to another page between two clicks. Recent in Chat loads more as it scrolls and drops the ids it already shows.
  - An agent filter that includes deleted agents (row 40).
  - An origin filter and column (row 4).
  - Search on titles and the owner's email or name (row 39), with a "no results" state.
  - Names with the email under them (row 45).
- **v1.1 changes:** thumbs down on the row (row 20).

**F8 · Agentic executions**
- **Code:** `components/agentic-executions/`. The run page's logic moves out of `pages/…/agentic-executions/(id)/index.tsx` into `components/agentic-executions/execution-page.tsx`, so the page stays thin.
- **v1.0 list changes:**
  - A Running tab (waiting and running together) and Started by (row 30). A `?status=` read from the page URL is checked against the known statuses before it is sent, since the API answers an unknown one with 400.
  - Run names (row 29).
  - A run that its agent stopped (`failed`, with a failure code that its plugin defines) reads "Stopped by the agent". The codes in `ExecutionFailureCode` (`runtime_error`, `max_retries_exceeded`, `validation_failed`, `unknown`) are technical failures and read "Failed". There is no count of them: the API has no such status.
  - A run that has not started shows the time since it was submitted. `started_at` is set when the run is created, so v1.0 cannot say how long a run that has started was waiting.
- **v1.0 run page changes:**
  - The input shown as fields, and the result as a tree.
  - "Run again" opens the form, filled in.
  - A run and its conversation open only under their own workspace (B27, B29).
  - Steps from the run's `steps` (B2), without a time: they are saved together when an answer is ready, so a run in progress shows none until its first answer. "Open as conversation" is there for people who can read that conversation: the person who started the run, and those B2 names. The chat route lets in the holders of a run permission as well (`agentic_execution.create`, `agentic_execution.view_all`), for an existing conversation only; the server decides which ones they can read. The Chat item, the new chat page and the home rule keep their own permissions.
  - A run waiting to start says how many other runs in the workspace are waiting or running, without naming a cause. Only people with `agentic_execution.view_all` see this line, because the API shows everyone else just their own runs.
- **v1.0 new run changes:**
  - Pick what to run, across agents. New run and Run again need `agent.view` as well as `agentic_execution.create`, because the run types are listed per agent.
  - A form built from the definition's JSON schema, which checks the input before it is sent.
- **v1.1 changes:** the stuck rule (row 36) and the latest step's label (row 18).
- **Not in v1:** the reference-field picker (row 34) and the same-failure count.

**F9 · Integrations**
- **Code:** `components/integrations/`.
- **v1.0 changes:**
  - Tabs All · Bring content in · Give agents tools, with counts, kept in the URL (row 27). An integration can be in both or in neither.
  - No status or last sync, because the server doesn't store them yet (row 5). A column says what each integration does instead. Two problems show, first in the list and in a Status column that is only there for them: "Sign-in expired", with Reconnect, and "Not working" for a type whose plugin isn't installed.
  - Add integration starts from a menu of the types. The form is made from the type's schema, hides secrets, and can start the first import. Settings can sync after saving.
  - A sync says that it started, not when it ends.
  - The OAuth popup shows the outcome (row 54), and the form gives the reason when it failed.
- **v1.1 changes:** status and last error (row 5).
- **Backend, no row yet:** saving replaces the whole config, and renewing takes the refresh token from the request, while the server also renews tokens on its own. The form therefore reads the stored settings again right before it saves or renews, and puts only what changed over them. A renewal in that short moment is still lost. `PATCH` that merges the changed settings, and a renewal that uses the stored token, would close it.
- **Not in v1:** platform logos (row 33).

**F10 · Entities** (the sidebar group "Data")
- **Code:** `components/entities/`.
- **v1.0 changes:**
  - One generic list per type, with a count and pagination.
  - Long text cut to two lines; lists readable, with a dash for none.
  - A record opens in a side sheet (`ui/sheet.tsx`) built from the list fields. The open row stays selected, and Esc closes the sheet.
  - A notice when the page number is past the end.
  - "From \<domain definition\>" (row 3, part a).
- **v1.2 changes:** the description and "where this comes from" (row 3, part b), icons (row 28), search (row 41), and more fields in the sheet (row 42).

**F11 · Workspace settings**
- **Code:** `components/data-sets/` (`edit-data-set-form.tsx`, `data-set-access-list.tsx`) and a new `workspace-settings.tsx` for the tabs.
- **Changes:**
  - One page with the tabs General · Models · Access. With only one tab available, the tab bar is hidden.
  - Search in the model list. A toast after Save.
  - Delete workspace asks you to type the name, and shows a failure in the dialog.
  - Access shows role descriptions and confirms before removing access.
- **Not in v1:** Everyone with access, and "who keeps access" after a removal (row 1 data; the review said "if it's in the API", and it is not).

**F12 · Workspaces**
- **Code:** `components/data-sets/data-set-list.tsx`.
- **Changes:** agent and access counts (row 43), and the route guard (D20).

**F13 · People**
- **Code:** `components/users/`, `components/service-accounts/`, and a new `components/groups/`. Groups move out of `components/roles/groups/`.
- **List changes:**
  - Three tabs, each shown with its view permission.
  - Search (row 56).
  - The name above the email (row 45). Status in words, and Reactivate in the menu.
- **Person page changes** (row 44):
  - Groups and global roles, from the B10 detail.
  - Workspace access from the person's `roles` (B9): one request, direct grants and grants through groups.
  - Deactivate as its own action, with a confirmation and the last-admin refusal (row 47).
- **New and edit changes:**
  - First and last name (row 45).
  - Errors under their fields, including "too short".
  - The admin switch only for admins.
- **Group page changes** (replaces the dialog): members link to their pages; Remove asks first; workspace roles on every workspace in one call (row 46).
- **Service account changes:** a Roles column ("Agent Interaction · Riverside Clinic", or, when the list is empty, "No roles you can see": the API leaves out grants on workspaces the caller cannot see) from `roles` (B9), shown as "Roles hidden" when `roles` is null (the caller can read no kind of role); when the caller lacks one of `global_role.view`, `data_set_role.view` or `group.view`, the column notes that some roles are hidden; the name without `@suvereo.internal`; Reset token asks first, and a refusal (an admin account) shows in the dialog; "Token shown once" links to the API docs.
- **Set password:** a refusal shows in the dialog; success is a toast.
- **An admin's page** (seen by Access Management): no actions, with the reason shown.
- **Not in v1:** Joined, Last sign-in, and the summary line (row 1b).

**F14 · Roles**
- **Code:** `components/roles/`, with a role page in `components/roles/role-page/`.
- **List changes:**
  - Global and Workspace tabs, with descriptions, a "Held by" count (row 48), "What it allows" (row 49) and a count under the table.
  - Admins appear as a card that opens Admins. The Admins page shows names and one locked line. Removing the last admin is blocked and names the other admin (row 47).
- **Role page:**
  - The Permissions tab has a summary per area, folded areas, and a save bar with a toast.
  - The Members tab has a picker dialog and names. A workspace role has Granted on instead (row 2).
  - Access Management sees one read-only line.
- **New role:**
  - "Tick both" is driven by `lib/permissions/dependencies.ts`.
  - Create is off while a requirement is missing.
  - A role that widens access is confirmed in words.
- **v1.1 changes:** "Workspace" wording in permission names (row 50).
- **Not in v1:** the delete-role dialog's details (rows 48 and 1).

**F15 · System**
- **Account menu:** the real name and roles (rows 23 and 45), Profile (row 45, with a toast), Change password (row 24), and the Theme submenu.
- **Error page:** an illustration, Reload, and a link home.
- **Not found:** an illustration and a link to the person's landing page.
- **OAuth pages:** returning, failed and expired (rows 54 and 55).

**F16 · Plugins (v1.1)**
- **Changes:**
  - A read-only list grouped by kind, with package and version (row 51).
  - "Gives agents tools" (row 27), and links to the docs.
  - A plugin that failed to load sits on its own row, with a red dot on the sidebar item (row 53).
  - Agent type descriptions come in v1.2 (row 52).
- **Rows:** 22, 51, 53 (v1.1); 52 (v1.2).

**F17 · Always-On Agents** (its own batch, see [Always-On Agents batch](#always-on-agents-batch))
- **Code:** `components/always-on-agents/`.
- **Changes:** built from its own Figma design pass.

## Design follow-ups before coding

`main` gained these things after the screens were drawn. A small Figma pass settles each one before the commits that need it:

- **Always-On Agents** (#167, #171), before F17: a full design pass on page 13. That means the sidebar item in the `MainSidebar` component; the list, the Start dialog, the instance page, the events and the Terminate dialog, with their states; and the permission area on the role screens.
- **Tool narration** (#137): drawn. The text that the model writes before a tool call shows in the step line, which folds once, when the answer is done.
- **Files that agents send** (#172): drawn. They sit under the answer with Download, a version, and an image preview. An image that a person attached is a thumbnail that opens large.
- **Sandbox settings** (#157, #169, #172, #177): "Use sandbox" and the file upload setting on the agent (before F5); the sandbox provider and "Keep workspace between sessions" on the workspace (before F11). Until then the parts on `main` stay, in the new colours.

## Backend

### Who writes what

- **The revamp** writes the v1.0 rows (B0–B31) and the v1.1 rows 5, 19, 36 and 22/51/53, one commit each.
- **The team** owns the rows that change the agent runtime, the plugin contract or permission data: 16, 18, 20, 21 (retry), 50, and the `suvereo-common` release (3b, 28, 41, 42, 52). This spec proposes a contract for each one. The team may change a contract; the frontend follows it. If the team prefers, the revamp writes these rows too, and the team reviews them.

### Rules shared by all rows

- **Search** uses DRF `SearchFilter` (`?search=`), and **ordering** uses `OrderingFilter` (`?ordering=`). Each is added per view, next to `DjangoFilterBackend`. This is their first use in the repo; rows 39, 41 and 56 share it.
- **"Mine" filters** use `?mine=true` (rows 8 and 30).
- **Query parameters** refuse a value they do not know with a 400. A blank value (`?status=`) counts as not given, as in `django-filter`. `?ordering=` is the exception: DRF ignores a field it does not know.
- **Ordering** with `?ordering=` always ends on the primary key, in the direction of the first key (`StableOrderingFilter` in `utils/filters.py`), so the order of an unchanged list is always the same. When rows move while someone pages through (a list by last activity), a page can still repeat or miss a row: the frontend drops repeats by id, and loads the list again from the top on return to it and after an action.
- **List-only fields** go on new `*ListSerializer` classes, not on serializers that are nested elsewhere.
- **Counts** come from `Subquery` or `Count(distinct=True)` in `get_queryset`. There are no per-row queries.
- **Names:** `first_name` and `last_name` go on `UserSummarySerializer`, on the account, and next to `user_email` on conversations and runs (B11), so every place that names a person can show the name.
- **Authorization:** every new view passes `account/tests/test_endpoint_authorization.py`. A view that a person uses only on their own account goes into `SELF_SCOPED_VIEWS`.
- **Module size:** modules stay at 300 lines or fewer. `agent/conversation/views.py` (298 lines) is split into a `views/` package first.

### v1.0, in commit order (the revamp)

| Commit | Row | Change | API | Where | Gate |
|---|---|---|---|---|---|
| B0 | — | Split `agent/conversation/views.py` into a `views/` package, re-exported from `__init__.py`. No change in behaviour. Tests that patch `agent.conversation.views.X` move to the submodule path, and the `SELF_SCOPED_VIEWS` key for `SupportedFileTypesView` follows | — | `agent/conversation/`, its tests, `account/tests/test_endpoint_authorization.py` | — |
| B1 | 47 | Refuse removing admin from, or deactivating, the last active admin (people only; service accounts skip the check, decision 1) | 400 `{"detail": …}` from a new `LastAdminError(APIException)` with `status_code = 400` | `LastAdminGuard` (`account/services/`), called from `OnlyAdminsManageAdminsMixin.lock_for_update` inside each update's transaction. It locks the edited user's row, and runs changes that could remove an admin one at a time (an advisory lock), re-checks admin-only access on the locked row, then checks that another active admin remains. Updates save only the fields they set | Existing |
| B2 | 35 | A run's steps, and its conversation for people who see every run | `steps: [{tool_name, text, created_at}]` on the run detail, one per tool call, with or without narration, and without arguments or tool output. A turn's steps are saved when its answer is ready, so `created_at` is that time, not when the tool ran. The conversation content leaves out tool calls that have no narration, so the run page cannot rely on it | `AgenticExecutionDetailSerializer`; `Conversation.objects.visible_to`, `ConversationTaskStatusView` | `steps`: whoever can open the run. The conversation: `agentic_execution.view_all`, for run conversations only and read only. This widens access: `visible_to` also gates the WebSocket and the conversation's files. If the team prefers not to widen it, `steps` alone serves the run page, and "Open as conversation" stays with the person who started the run and people who hold `conversation.view_all` |
| B3 | 29 | The definition name with each run | `execution_name`, falling back to the key | `agent/serializers/agentic_execution.py`, with the key-to-name map built once per request | Existing |
| B4 | 26 | The run id on a run's conversation | `agentic_execution_id` (`is_execution_conversation` stays for today's frontend) | `ConversationContentSerializer`, plus `select_related` | Existing |
| B5 | 30 | "Mine" and several statuses on runs | `?mine=true`; `?status=pending,in_progress`; 400 for an unknown status, like the Always-On instance list (a change for API callers that send one today: noted in the commit), and for a `mine`, `agent_id` or `dataset_id` that cannot be read | `agent/agentic_execution/filters.py` | Existing |
| B6 | 8 | "Mine" and last activity on conversations | `?mine=true`; `last_activity_at`; `?ordering=-last_activity_at` (`StableOrderingFilter`; the default order is unchanged). `data_set_id` and `agent_id` answer 400 for a value that is not a number | `ConversationListView` with a `ConversationFilter`. Also fixes the list's N+1: `select_related("agent", "user")`, and the agent type name read from one registry map per request instead of per row. A concurrent index on messages `(conversation, -created_at)`, in migration 0046 | Existing |
| B7 | 38 | Last activity per agent | `last_activity_at` on the agents list (new `AgentWithActivitySerializer`): the latest conversation or run by anyone, not only what the caller can open (decision 5). It gives a time and nothing about who or what, and a test pins that `agent.view` alone is enough for it and opens nothing else | `agent/views.py` | `agent.view` |
| B8 | 27 | Whether an integration gives agents tools | `provides_tools` on integrations and integration types | `catalog/serializers.py`, `catalog/integrations/views.py` | Existing |
| B9 | 1a | The roles an account holds (new split of row 1) | `roles: [{id, name, scope: "global"\|"data_set", data_set: {id, name} \| null, via_group: {id, name} \| null}]` on the service account list and detail; reused by B10 and B12. An entry is listed only when the caller can read everything it names: the role (`global_role.view` or `data_set_role.view`), the group (`group.view`) and the workspace (one the caller can see). Entries are unique by (`scope`, `id`, `data_set.id`, `via_group.id`), not by `id` alone. `roles` is null when the caller can read neither kind of role | New `RolesHeldSerializer` in `account/serializers/`, fed by one prefetch (`global_roles`, `user_groups__global_roles`, the user and group workspace assignments) so the list has no N+1 | `service_account.view` (existing) |
| B10 | 44 | Read one user, and one service account, with what the person page shows | `GET api/users/:id`, `GET api/service_accounts/:id`; the detail adds `roles` (B9) and `groups: [{id, name}]`, null without `group.view`. The person page shows null as hidden, never as none | `UserView` becomes `RetrieveUpdateAPIView`; `ServiceAccountView.get`; the service-account route gets a name; the Swagger decorators on `UserView` and `UserPasswordView` move from `get_object` to the handlers | `user.view`, `service_account.view` |
| B11 | 45 | First and last name: read, create, edit, and edit your own; on every payload that names a person | `first_name`, `last_name` on users, `UserSummarySerializer` and `GET api/account`; `PATCH api/account` (names only); `user_first_name`, `user_last_name` next to `user_email` on conversations and runs (additive). Service accounts get 403 on `PATCH api/account`. Always-on instances still show `owner_email` only; their names come with the Always-On batch | `account/serializers/users.py`, `AccountSerializer`, `AccountView`, `agent/conversation/serializers.py`, `agent/serializers/agentic_execution.py` (the runs list already selects `conversation__user`, since B3) | `user.add`, `user.change`, self |
| B12 | 23 | Roles on the account (names come from B11) | `roles` (B9); the account menu picks the global roles and the current workspace's. You can always read what you hold: on your own account, person page and service-account row, `roles` and `groups` skip the read checks of B9 and B10. Roles on temporary workspaces are never listed | `AccountSerializer`; the data set is checked with `datasets_visible_to` | Self |
| B13 | 13 | Who to contact without access | `support_contact` (string or null) from `ECL_SUPPORT_CONTACT` | `AccountSerializer`, `pecl/settings.py`, `sample.env` | Self |
| B14 | 4 | Origin of conversations and runs | `origin`: `"panel"` or `"api"`, derived from `user.is_service_account`, so it says who started it, not how (a person scripting the API counts as `"panel"`); `?origin=` on conversations only, as F7 asks. Always-on conversations report their owner's origin until the Always-On batch decides what they show | Conversation and run serializers; runs first, chats with F7 | Existing |
| B15 | 2 | Where a workspace role is granted | `granted_on: [{id, name}]` on the role detail, limited to workspaces the caller can see | `DatasetRoleDetailSerializer` | Existing |
| B16 | 46 | A group's workspace roles in one call | `GET api/groups/:id/data_set_roles` returns `[{id, data_set: {id, name}, role}]`. Like the per-workspace access list, it needs `data_set_role.assign`: the group page hides the section without it rather than showing an error | New `account/views/group_dataset_roles.py` (the `Dataset` spelling of its neighbours) | `data_set_role.assign` |
| B17 | 48 + 49 | Holder counts and permissions in role lists (one serializer pair) | `user_count`, `service_account_count`, `group_count`; `permissions` | New `GlobalRoleListSerializer`, `DatasetRoleListSerializer`; `GlobalRoleQuerySet.with_counts()` and `DatasetRoleQuerySet.with_counts(data_sets)`, one correlated subquery per count (`utils.aggregates.count_per_row`) rather than the joined `Count(distinct)` of `UserGroupQuerySet.with_counts()`. Direct holders only; deactivated accounts count, internal ones do not; dataset role holders only on data sets the caller can see. `permissions` in these lists leaves out codes that are no longer declared, as `AccountSerializer` does, so one stale row cannot break the page; writes stay strict | Existing |
| B18 | 43 | Counts per workspace, only when asked | `?with_counts=true` adds `agent_count` (null without `agent.view` on that workspace) and `access_count` (direct grants to people and groups; null without `data_set_role.assign`). Only the Workspaces page sends it, so the root loader, which fetches this list on every navigation, pays nothing | New `DataSetListSerializer`, `DataSetQuerySet.with_counts` (one correlated subquery per count). `agent_count` follows the agent list: corrupted agents count for admins only. `access_count` counts accounts and groups once each and leaves internal accounts out, as the role lists do; the access page still lists internal accounts, which in practice only hold roles on temporary workspaces. For a caller without `data_set.view` the visibility filter is a DISTINCT, so the subqueries run for every visible workspace, not only the page; fine at the workspace counts one person sees | Existing |
| B19 | 39 | Search conversations | `?search=` on the title and the owner's email, first name and last name (names since B11); every word must match. With `?mine=true` on the title only, because the caller owns every row there | `ConversationListView` | Existing |
| B20 | 40 | Agent filter choices, deleted agents included | `GET api/conversations/agents?data_set_id=` returns `[{id, name, dataset, deleted_at}]`. Deleted agents can share a name with each other and with a live one, so the filter labels them "(deleted)". Not paginated | New view in `agent/conversation/views/` | Conversation visibility |
| B21 | 56 | Search people (new row) | `?search=` on users (email, names), service accounts (email), groups (name, description) | The three list views | Existing |
| B22 | 24 | Change your own password | `POST api/account/password` `{current_password, new_password}`: 200 with a new token pair; every earlier token, the caller's included, stops working at once, so the client sends every later request with the new pair; 400 per field; 403 for service accounts | New `OwnPasswordSerializer`; runs `validate_password`; the user's row is locked from the check to the save; token refresh now checks the password hash, as access tokens do; the view joins `SELF_SCOPED_VIEWS` | Self |
| B23 | 54 | The OAuth outcome on the popup redirect | `outcome=connected\|failed`; `connected` only when the exchange produced a config | `catalog/integrations/oauth/responses.py` | Public view (existing) |
| B24 | 55 | Dead-end OAuth pages in the panel's look | `ECL_OAUTH_FRONTEND_URL`, the panel's origin: an expired flow, or one with no trusted origin, redirects to `/oauth/complete?outcome=expired\|failed` with no state; a flow started from that origin may return to it; when it is unset, a page styled with the panel's colours | `catalog/integrations/oauth/`; the value is checked at startup. The origin decides only where the popup goes: the result is stored for every flow, so a client that polls `oauth/result` without a browser origin still gets it, after the endpoint has checked the account and its permission | Public view (existing) |
| B25 | 3a | The domain definition of each entity type | `domain_definition: {name, label}` on `GET api/entities`, from the app config, with no contract change; null when the entity's app is not a domain definition | `catalog/entities/views.py`, `registry.py`, new `serializers.py`; entries resolved as `INSTALLED_APPS` resolves them | Existing |
| B26 | — | The ready-made agents a new workspace gets | `ready_made_agents: [name]` on `GET api/config`: the agent types whose default configuration is valid, which are the ones `preconfigure_agents` creates. Today's `GET api/agents/types` lists every type, and only for people who can already add or change agents somewhere | `AgentPreconfigurationService`, `ConfigView` | Existing |
| B27 | — | The workspace of a run | `dataset_id` on runs, named like the filter of the runs list | `agent/serializers/agentic_execution.py` | Existing |
| B28 | — | Runs whose input has a date, a Decimal, a UUID, a URL, a set or an Enum | Starting one answered 500, because the checked input was saved as Python values. It is now saved exactly as it was sent, and the run reads it through `INPUT_TYPE`. A field left out is not in the saved input, where `main` added its default. An input that fills in a secret field (`SecretStr` or `exclude=True`) answers 400, because an input is stored and shown as it is | `agent/agentic_execution/secret_input.py` | Existing |
| B29 | — | The workspace of a conversation | `data_set_id` on the conversation detail, named like the filter of the conversation list | `agent/conversation/serializers.py` | Existing |
| B30 | — | Whether a run's conversation has anything to read | `has_conversation_messages` on the run detail, for "Open as conversation" | `agent/serializers/agentic_execution.py` | Existing |
| B31 | — | Who sent a file, after the file is cleaned up | `file_source` on a message stays filled. `clean_uploaded_files` deletes a file after 48 hours, and its message then lost the source, so an agent's file looked like the person's. The source is now a column on the message (migrations 0047 and 0048, which fills it for old messages) | `agent/models/message.py`, `ConversationFileMessageService` | Existing |

### v1.1

**The revamp:**

- **Row 5 · Sync state per integration** (migration).
  - New fields: `sync_status` (`idle`, `queued`, `in_progress`, `succeeded`, `failed`), `last_sync_started_at`, `last_synced_at`, `last_sync_error` and `last_sync_error_kind` (`authentication`, `configuration`, `connection`, `no_manager`, `unknown`).
  - The error text is truncated and has secrets removed. The fields are read-only on `IntegrationSerializer`.
- **Row 19 · Upload failures.**
  - The upload task reports `FAILURE` with `result.error` instead of a failure inside `SUCCESS`. The error is a text written for people, never the exception's.
  - Progress uses `update_state("PROGRESS")`.
  - `TaskStatusView` answers `FAILURE` and `PROGRESS` only after the check it already makes for `SUCCESS`: the task is of the type the endpoint serves, and its conversation is one the caller can see. Otherwise it answers `PENDING`. Both states therefore carry `task_type` and `conversation_id`.
  - The original file name is stored (`original_name`, migration). The MIME type already is, in `content_type`.
  - Files sent with a run are read inside the request that starts it, so they have no task to report on. They get the same `original_name`.
- **Row 36 · Stuck runs.**
  - A beat task, `fail_stuck_agentic_executions`, runs every 5 minutes. It marks runs that have been pending or in progress for too long as failed: `runtime_error`, "never started" or "stopped responding".
  - Every change of status becomes a conditional update, not only the beat task's: a worker claims a run with `pending` → `in_progress` and gives up when the claim changes no row, and `finished` and `failed` are written only over `in_progress` (or `pending`, for the beat task and the failure hook). A late worker can then neither restart nor overwrite a run that was failed.
  - A new `worker_started_at` (migration) is set by the claim. The "stopped responding" limit counts from it, since `started_at` is the time of creation.
  - The run task gets `soft_time_limit` and `time_limit`, as `always_on_agent/tasks.py` has.
  - The timeouts are settings.
- **Rows 22, 51, 53 · Plugins.**
  - `GET api/plugins` returns `[{kind, path, key, name, description, package, version, status, error}]`.
  - It walks each registry setting one path at a time, so one failing class gets its own row.
  - Package and version come from `importlib.metadata`.
  - The code goes in a new sub-package `catalog/plugins/`, recorded in `server/AGENTS.md`.
  - `description` comes back for agent types here too, once row 52 lands, so `plugin.view` alone is enough to read the page (`api/agents/types` needs `agent.add` or `agent.change`).
  - The gate is a new `plugin.view` permission (decision 3). A permission needs a content type, so it is declared in a model's `Meta.permissions` with a migration, and added to `permission_codenames.py`, the rules, `account/tests/public_permission_codes_contract.py` and `frontend/src/lib/permissions/codes.ts`.

**The team (proposed contracts):**

- **Row 16 · Stop.**
  - `POST api/conversations/:id/cancel/` returns 202, or 409 "Nothing is being answered". It makes the same checks as sending a message, before it looks at the turn: the caller owns the conversation, holds `conversation.converse` on the workspace, and the conversation is interactive with an agent that still exists.
  - The request names the turn it stops (the `task_id` from sending the message), so a late Stop cannot cancel the next answer.
  - The socket sends `stopped {output, text}`.
  - Cancellation is cooperative: a cache flag, checked by the callback handler (`raise_error = True`). The task saves the partial answer with a stopped state (migration) and does not retry. The partial text stays in the model's context, marked as stopped, so "go on" works.
- **Row 18 · Step labels** (research first).
  - The socket sends `tool_call {tool_name, tool_call_id, label}` and `tool_done {tool_call_id, status}`.
  - History returns tool steps with `tool_name`, `label` and `tool_call_id`, including steps with no narration.
  - The label comes from `ConfigurableTools.title()`. An optional `BaseTool.LABEL` can come later, in a contract release.
  - The WebSocket events are documented in `docs/`.
- **Row 20 · Feedback.**
  - `feedback` becomes optional. Thumbs map to `rating` 5 or 1.
  - `rating` and `feedback` are returned on history messages.
  - The conversation list gets `lowest_rating` or `?feedback=negative`.
- **Row 21 · Retry.**
  - `POST api/conversations/:id/retry/` returns 202 `{task_id, streaming}`, 400 "Nothing to retry" or 409 when busy, after the same checks as Stop.
  - Between automatic retries, the socket sends `retrying {attempt, max_retries}`.
  - `answering` is added to the conversation content.
  - Saving the answer ends the attempt. What comes after it (releasing the lock, sending `message_created`) can fail without starting another one, and a client that missed the message reads the saved answer from `message-push-status` (see [Issues found](#issues-found-while-mapping)).
- **Row 50 · "Workspace" wording.**
  - A data migration updates permission names, a label map goes in `entity_label`, and the seed texts change.
  - Starter-role descriptions change only where they still have the old seed text.
  - Until this lands, the frontend shows the server's text, so permission names on the Roles pages still say "data set" while the rest of the UI says "Workspace" (against D15, for one release). This replaces the earlier plan of a wording map in the frontend, so wording has one source. See decision 10.

### v1.2 · `suvereo-common` 1.1.0 (the team)

| Row | Change |
|---|---|
| 3b | `EntityMeta.description` and `written_by` (`"integration"` or `"agent"`) |
| 28 | `EntityMeta.icon` (a lucide name) |
| 41 | `EntityMeta.search_fields` and `ordering_fields`; `?search=` and `?ordering=` on records |
| 42 | `EntityMeta.detail_fields` (defaults to `list_fields`); `GET api/data_sets/:id/:slug/:pk/` |
| 52 | `BaseAgent.DESCRIPTION`, returned by `api/agents/types` |

How the release is done:

- **One version bump:** `plugins/suvereo-common/pyproject.toml` goes from 1.0.1 to 1.1.0. CI tests against the local path, but `server/pyproject.toml` installs from PyPI, so 1.1.0 is published before the pins in `server/pyproject.toml` and `server/pyproject.dev.toml` change and `server/poetry.lock` is regenerated.
- **New attributes:** a plugin's `EntityMeta` does not inherit from the base, so the server reads every new attribute with `getattr` and a default.
- **Reserved slugs:** an entity type cannot use the slug `integrations` or `roles`, because those URLs match first. This is documented, or checked when the type is registered.

### Issues found while mapping

- **One retry covers both the answer and its notification.** `respond_to_user_message_task` generates and saves the answer, then sends `message_created`, all in one `try` that retries. A failed send can therefore generate the answer a second time. Row 21 separates the two; it is done when a test shows that a failing send leaves one saved answer and one run of the tools.
- **Conversation list N+1.** The list read each row's agent and user, and loaded the agent registry once per row. Fixed in B6.
- **A question is saved with its answer.** The person's text is saved at the end of the turn, in one transaction with the answer. Until then `GET api/conversations/:id` returns neither, and nothing says that an answer is on its way, so a page that is reloaded in the middle of an answer shows neither the question nor the answer until it is loaded again. Saving the question when it is accepted, and returning the running `task_id` on the conversation, would let Chat pick the answer up. It changes the runtime's write path, so it is the team's call.
- **Last activity cost.** B6 and B7 read last activity at request time: one index lookup per conversation. An agent with tens of thousands of runs makes the agents list slow. A stored `last_activity_at` on conversations, updated on every message write (including bulk inserts), would remove that; it changes the runtime's write paths, so it is the team's call.
- **Integration plugin lookups.** `IntegrationSerializer._get_plugin_class` reloads every integration plugin for each field of each row, and a plugin path that cannot load turns the whole integration list into a 500. One tolerant map per serializer, as B3 and B6 do, fixes both; five existing tests patch `get_plugin_class_by_type` per type and move with it, so it is a separate cleanup.
- **Undeclared permissions in role payloads.** `PermissionCodeField` raises `ImproperlyConfigured` for a permission row that is not in `PERMISSIONS`, for example one left behind by a removed plugin. The role detail already fails on such a role. `AccountSerializer` drops such codes, and the role lists of B17 do too. Whether the role detail should as well is the team's call.
- **A rehash ends other sessions.** When a Django upgrade raises the password hashing cost, a person's next sign-in rehashes their password. The stored hash changes, so with `CHECK_REVOKE_TOKEN` their other sessions end, as after a password change. This is Django's behaviour on `main` as well. Tying the revoke claim to something a rehash does not change is the team's call.
- **Misplaced Swagger decorator.** `UserView` has its Swagger decorator on `get_object`. B10 fixes this.

## Pull requests, commits and review

- **Branches.** `ui-revamp` starts from `main`. The work arrives as a chain of draft pull requests: the first one targets `ui-revamp`, and each later one targets the one before it. Approved pull requests merge into `ui-revamp` in order, and one last pull request takes `ui-revamp` to `main`.
- **One feature or flow per pull request.** It can hold backend and frontend work, in separate commits, and its description lists which commit is which.
- **Order.** This spec, design tokens and themes, names and roles on accounts, shared components, the shell, then one pull request per area. The Always-On Agents batch, v1.1 and v1.2 follow. The commit numbers B0–B30 and F1–F16 name the work, not its order in the chain.
- **Proof.** A pull request with UI shows it next to the Figma frame, in light and dark.
- **Commit messages.** The subject is in the imperative, like the repo's. The body of a backend commit gives:
  - the row;
  - the API change (fields, parameters, status codes);
  - the permission;
  - whether there is a migration.

  The body of a frontend commit names the backend rows it reads.
- **Checks on every commit:**
  - **Backend:** `ruff check`, `ruff format --check`, `scripts/lint/check_conventions.py`, and `pytest` for the apps it touches. The full suite runs for every pull request.
  - **Frontend:** `pnpm lint` and `pnpm build`. Light and dark are compared by eye with the Figma screen.
- **Review.** A reviewer who did not write the commit reads the diff against this spec and the `AGENTS.md` files. Findings are fixed in the same commit before the next one starts. A second reviewer reads each whole pull request before it is opened.
- **Docs:**
  - `frontend/AGENTS.md` gains the tokens, toasts, illustrations and new `util` components.
  - `server/AGENTS.md` records `catalog/plugins/`.
  - `docs/` gets the WebSocket events (v1.1) and the new settings (`ECL_SUPPORT_CONTACT`, `ECL_OAUTH_FRONTEND_URL`).

### Always-On Agents batch

Always-On Agents is new on `main` (#167, #171) and gets its own design, so it lands as a separate batch of commits. The team can review, take or hold it apart from the rest of the revamp.

- **Order:** it comes after the v1.0 frontend layers it builds on (F1–F3). Nothing else in v1 depends on it.
- **Backend first:** one commit per row (proposed 57–61, numbered A1–A5 when their releases are set), with tests.
- **Frontend after:** the list, Start, the instance page with activity and the owner's chat box, then the sidebar item.
- **Shared layers:** the batch uses them and changes none of them. Until it lands, F3 keeps `main`'s existing item and pages as they are, so nothing on `main` goes missing between commits.
- **Subjects:** every commit subject starts with "Always-on agents:", so the batch is easy to find, skip or cherry-pick.
- **Gate:** it starts only after the design pass is approved.

## Out of v1

| Row | What | When |
|---|---|---|
| 1b | Effective access (person summary line, Everyone with access, who keeps access after a removal or a role delete). 1a, the roles one account holds, is in v1.0 (B9) | v2 |
| 2 | "Granted on" in the Workspace roles list (the role page has it in v1.0) | v2 |
| 10 | Brand colour per instance | v2 |
| 12 | API-key status per provider | Stretch |
| 14, 31 | Broken agents for builders, and `corrupted` on the agent detail | v2 |
| 15 | Record tool-integration failures | v2 |
| 17 | Agents ask the person a question | v2 |
| 25 | Why an answer failed | v2 |
| 32 | Source chips | v2 |
| 33 | Integration logos | v2 |
| 34 | Reference fields and the picker | v2 |
| 37 | Suggested follow-ups | v2 |
| 45 (part) | Joined and Last sign-in | v2 |
| 48 (part) | The delete-role dialog's details | v2 |
| — | Same-failure count on a run; a ⌘K "Jump to…" palette | v2 |
| 11 | Model filtering | Done on `main` (#149, #155) |
| 6, 9 | Scheduled syncs, a home summary endpoint | Not needed |

## Decisions (14 Dec 2026)

1. **Last admin (row 47):** only active people count; service accounts skip the check.
2. **No-access contact (row 13):** only the contact the operator configures (`ECL_SUPPORT_CONTACT`). Admin emails are never returned.
3. **Plugins gate (row 22):** a new `plugin.view` permission, which admins hold automatically.
4. **Access count (row 43):** direct grants to people and groups.
5. **Last activity (row 38):** everyone's conversations and runs.
6. **Stopped answers (row 16):** the partial text stays in the model's context, marked as stopped.
7. **Routes:** `/conversations` and `/settings` replace `/history`, `/edit` and `/users`, which redirect.
8. **Frontend tests:** no runner in v1. Vitest is proposed to the team as a separate change; logic stays in small pure helpers.
9. **Chat runtime (rows 16, 18, 20, 21):** the team writes the backend; the frontend follows their contract.
10. **Wording (row 50):** the Roles pages show the server's "data set" wording until row 50 lands in v1.1.
11. **"3 failed in a row":** on the Agent page in v1.0. On the Agents list only if the team adds a field to B7.
12. **Row 1:** split. 1a (the roles one account holds) is v1.0, commit B9. 1b (effective access) is v2.
13. **Design gaps from `main`:** tool narration gets a small Figma pass before F6. Always-On Agents gets its own full design pass and is in v1 (F17).
14. **Access to Data (22 Dec):** v1 keeps today's rule: whoever has access to a workspace can read its Data lists, whichever role they hold. The role screens say so. A view permission for entities, like the other areas have, is open for feedback on the Data pull request.

## Appendix · Rows and releases

| Release | Rows |
|---|---|
| v1.0 | 1a, 2 (role page), 3a, 4, 7 (frontend only), 8, 13, 21 (reconnect, frontend only), 23, 24, 26, 27, 29, 30, 35, 38, 39, 40, 43, 44, 45 (names), 46, 47, 48 (lists), 49, 54, 55, 56 |
| v1.1 | 5, 16, 18, 19, 20, 21 (retry), 22, 36, 50, 51, 53 |
| v1.2 | 3b, 28, 41, 42, 52 |
| v2 | 1b, 2 (Workspace roles list), 10, 14, 15, 17, 25, 31, 32, 33, 34, 37, 45 (Joined, Last sign-in), 48 (delete dialog) |
| Stretch | 12 |
| Done or not needed | 6, 9, 11 |

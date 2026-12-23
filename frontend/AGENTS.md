# Frontend

The management platform for Suvereo: an admin-panel-style UI for configuring data sets, agents and integrations, managing users, groups and roles with granular permissions, and chatting with agents. It talks to the server API.

React 18 + TypeScript + Vite + Tailwind. Run commands from `frontend/` with pnpm.

## Commands

- Install: `pnpm install`
- Dev server: `pnpm run dev` (needs `VITE_API_BASE` and `VITE_WS_BASE`)
- Build (type-check + bundle): `pnpm build`
- Lint: `pnpm run lint`, fix: `pnpm run lint:fix`
- Regenerate the design tokens: `pnpm run tokens`

## Structure

- `src/main.tsx` — routes (`createBrowserRouter`) and the `protectedLoginLoader` that redirects unauthenticated users; `src/App.tsx` — authenticated layout with `ApplicationContextProvider` and sidebar
- `src/pages/` — route components, laid out like the URLs (`data-sets/(id)/...`). A page is thin: it composes `PageMain`, `PageHeading` and one feature component.
- `design-tokens/` — the design tokens; `src/styles/tokens.css` is generated from them
- `src/components/<feature>/` — feature components, with their hooks in `hooks/`
- `src/components/util/` — shared building blocks (`PageMain`, `PageHeading`, `AuthLayout`, `CheckboxField`, `DialogScrollArea`, `PaginatedTable`, `EmptyState`, `SkeletonLoader`, `RequirePermission`, `FilterMenu`, `RowLink`, `SearchField`, `PageSection` for a titled part of a page, `LinkTabs` for tabs with their own address, `GrowingTextarea` for long text)
- `src/hooks/` — hooks that several features share, such as `useChangeFilters` for list filters kept in the URL, `useDialogState` for a dialog about one item, and `useAnswer` for one request with its loading, failure and retry
- `src/components/ui/` — Radix primitives and generic form/modal components styled with Tailwind (excluded from ESLint)
- `src/lib/api.ts` and `src/lib/api/` — the API client; `src/lib/types.ts` — shared domain types
- `src/lib/permissions/` — permission codes and role-form logic
- `src/lib/application-context.ts`, `use-application-context.ts` — shared state: data sets, current data set, available agents, account. After adding, saving or deleting an agent, call `putAgent` or `removeAgent` from it
- `src/lib/time.ts`, `src/lib/text.ts`, `src/lib/tool-name.ts` — how times, waits, durations, counts, lists and the names of tools are written
- `src/lib/json-schema.ts` — reads the JSON schemas that plugins send, for the forms made from them. An agent's settings come in the server's own format instead: `src/components/agent/type-settings/` reads, checks and writes them
- `src/lib/authentication-provider.ts` — JWT access and refresh tokens
- Forms use React Hook Form + Zod. Path alias `@/*` maps to `src/*`.

## Permissions

The server decides what is allowed; the frontend only hides what the user cannot use.

- Use the `PERMISSIONS` constants from `src/lib/permissions/codes.ts`, never string literals. They mirror the server's public permission codes.
- Gate routes in `main.tsx` with `RequirePermission` (`globalAnyOf`, `dataSetAnyOf`, `dataSetAccess`). It renders the not-found page and mounts nothing when access is missing.
- Gate controls (buttons, menu items, table actions) with `hasPermission(code)` for global permissions and `hasDataSetPermission(code)` for the current data set, both from `useApplicationContext()`. `canOpen(page)`, from there too, tells whether a workspace page opens, for a link to it. Permissions are already loaded in the context; do not fetch them again.
- A global permission and a data-set permission are not interchangeable. Use the one that matches how the server scopes the resource.

## API client

- Call the server only through `ApiClient` (`src/lib/api.ts`) and its per-resource sub-clients (`api.dataSets()`, `api.agents()`, …). Do not call `fetch` from components.
- Add a new endpoint as a method on the matching sub-client in `src/lib/api/`, extending `BaseApiClient`, which handles auth headers and token refresh. A new resource gets a new sub-client, registered in `ApiClient`.
- Sub-clients take the server's snake_case responses and return camelCase domain types; keep that mapping in the sub-client (see `toGroupOption` in `src/lib/api/groups.ts`).
- A module creates its client with `new ApiClient(authenticationProviderInstance)`.

## Design tokens

Colours, spacing, sizes, radii, shadows and motion come from `design-tokens/tokens.mjs`, which mirrors the variables in Figma. To change one, edit that file, run `pnpm run tokens` (it fails when a text colour gets too faint) and change the variable in Figma to match. A new token also needs a name in `tailwind.config.js` and, if it is not a colour, in `src/lib/utils.ts`.

| Figma | Class |
|---|---|
| `surface/panel` | `bg-surface-panel` |
| `text/secondary` | `text-fg-secondary` |
| `border/hairline` | `border-line-hairline`, `ring-line-hairline` |
| `icon/default` | `text-icon` |
| `accent/solid` | `bg-brand-solid` |
| `status/danger/text` | `text-status-danger-text` |
| `focus/ring` | the `focus-ring` utility |
| `Body/Small`, `Title/Page` | `text-small`, `text-page` |
| `radius/control`, `Elevation/Raised` | `rounded-control`, `shadow-raised` |

- Never write a raw colour, a Tailwind palette class (`bg-gray-100`) or a `dark:` colour. Each token already has a light and a dark value.
- In new code the shadcn names (`bg-accent`, `text-muted-foreground`) stay inside `src/components/ui/`. `bg-accent` is the grey hover, not the brand colour.
- Icons in outline, secondary and ghost buttons are grey. When such a button has its own text colour, put `text-current` on the icon.
- For space use Tailwind's scale: `gap-2` is `space/8`.
- What opens and closes takes its animation from `src/lib/motion.ts` (popovers and menus, tooltips, dialogs, scrims). Elsewhere use `duration-fast` to `duration-slower` with `ease-standard`, `ease-enter`, `ease-exit` or `ease-emphasized`. The duration tokens already shorten for people who prefer reduced motion; put movement behind `motion-safe:`.

## UI consistency

- Reuse before creating: look in `src/components/util/` and `src/components/ui/` first. Do not hand-roll a table, modal, empty state, loader or page heading that already exists.
- Every page inside the app uses `PageMain` and `PageHeading`; a screen before the app (sign in, first run, "no access yet") uses `AuthLayout` and `AuthHeading`, the only place for `font-display`; lists use `PaginatedTable` (or `Table` when the API returns everything at once), with `RowLink` in rows that open a page; empty lists use `EmptyState`; forms in dialogs use `FormModal`; destructive actions use `ConfirmDialog`.
- Chat is the one page without `PageMain` and the top bar: `ChatLayout` fills the panel, scrolls on its own and names itself in `ChatHeader` (`useOwnHeader` in `src/lib/breadcrumbs.ts`). It still sets breadcrumbs, which name the browser tab; mark text people wrote with `hiddenFromTab`.
- Confirm a save or an action with `toast.success` (sonner). Errors stay inline, next to what failed.
- Style with Tailwind and the existing `ui` components; merge class names with `cn` from `src/lib/utils.ts`. Do not add new UI libraries or one-off styles.
- Reference implementations: a simple page `src/pages/users/index.tsx` with `src/components/users/users-list.tsx`; a full CRUD feature `src/components/agents-table/`, with the page of one item in `src/components/agent/`.

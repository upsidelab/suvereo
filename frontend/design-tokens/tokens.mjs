/**
 * The design tokens, kept in step with the variables in Figma ("Suvereo-UI", page Foundations).
 * After a change here run `pnpm tokens`, which rewrites src/styles/tokens.css and checks the contrast.
 */

// Steps are named by lightness, not by use.
export const ramps = {
  neutral: {
    0: "#FFFFFF", 25: "#FAFAFB", 50: "#F6F6F8", 75: "#F4F4F6", 100: "#F1F1F4", 150: "#EAEAEE",
    200: "#DEDEE4", 300: "#CFCFD6", 400: "#A2A2AD", 450: "#9393A0", 500: "#8B8B97", 600: "#676773", 700: "#3B3B45",
    800: "#2B2B33", 850: "#202027", 900: "#18181D", 925: "#141419", 950: "#111116", 975: "#0B0B0E",
  },
  violet: {
    50: "#F6F4FF", 100: "#EFEBFF", 150: "#EAE5FF", 200: "#D9D0FF", 300: "#B6A6FF", 400: "#8462FF",
    500: "#7048FF", 600: "#5A29FE", 700: "#4B1FE0", 800: "#3A17AE", 900: "#2A1680", 950: "#1E1640",
  },
  green: {
    50: "#EEFBF2", 100: "#DDF3E6", 200: "#BBF7D0", 300: "#86EFAC", 400: "#4ADE80", 500: "#22C55E",
    600: "#16A34A", 700: "#15803D", 800: "#166534", 900: "#14532D", 950: "#0F2A1A", 975: "#102018",
  },
  blue: {
    50: "#EFF5FF", 100: "#E1EBFC", 200: "#BFDBFE", 300: "#93C5FD", 400: "#60A5FA", 500: "#3B82F6",
    600: "#2563EB", 700: "#1D4ED8", 800: "#1E40AF", 900: "#1E3A8A", 950: "#13213F", 975: "#121B2F",
  },
  red: {
    50: "#FEF2F2", 100: "#FDE4E4", 200: "#FECACA", 300: "#FCA5A5", 400: "#F87171", 500: "#EF4444",
    600: "#DC2626", 700: "#B91C1C", 800: "#991B1B", 900: "#7F1D1D", 950: "#3A1416", 975: "#2A1316",
  },
  amber: {
    50: "#FFF8EB", 100: "#FDEBD8", 200: "#FDE68A", 300: "#FCD34D", 400: "#FBBF24", 500: "#F59E0B",
    600: "#D97706", 700: "#B45309", 800: "#92400E", 900: "#78350F", 950: "#3A2408", 975: "#2A1C0E",
  },
};

// Translucent ink and light: hairline rings and scrims that work on any surface. [colour, opacity]
export const alpha = {
  "ink-4": ["#111116", 0.04],
  "ink-6": ["#111116", 0.06],
  "ink-8": ["#111116", 0.08],
  "ink-48": ["#111116", 0.48],
  "white-6": ["#FFFFFF", 0.06],
  "white-10": ["#FFFFFF", 0.1],
  "black-64": ["#000000", 0.64],
};

export const logo = {
  ink: "#15151F", violet: "#5A29FE",
  "ink-on-dark": "#FFFFFF", "violet-on-dark": "#9080FE",
};

// Everything that means "brand" points here, never at violet, so an instance can bring its own colour.
export const brand = {
  ...ramps.violet,
  "on-600": "#FFFFFF",
  "on-400": "#111116",
  logo: "#5A29FE",
  "logo-on-dark": "#9080FE",
};

// [name, light, dark, use]
export const theme = [
  ["surface/canvas", "neutral/75", "neutral/975", "App background behind the sidebar and the work panel."],
  ["surface/panel", "neutral/0", "neutral/950", "The inset work panel and white list cards."],
  ["surface/side", "neutral/25", "neutral/925", "Side columns inside the panel: Recent list, Sources panel."],
  ["surface/tray", "neutral/50", "neutral/900", "Grey tray that holds a white list; secondary buttons; search field."],
  ["surface/hover", "neutral/100", "neutral/850", "Hovered row or menu item; user chat bubble."],
  ["surface/selected", "brand/150", "brand/950", "Selected nav item or step. The brand colour marks where you are."],
  ["surface/selected-subtle", "neutral/150", "neutral/800", "Selected row in a neutral list, e.g. the open conversation in Recent. One step above surface/hover."],
  ["surface/inverse", "neutral/950", "neutral/50", "Tooltip."],
  ["surface/overlay", "alpha/ink-48", "alpha/black-64", "Dialog and sheet scrim."],
  ["surface/raised", "neutral/0", "neutral/900", "Composer, dialogs, popovers and menus. White in Light; in Dark one step lighter than the panel, because shadows don't show there."],
  ["text/primary", "neutral/950", "neutral/50", "Titles, body, names."],
  ["text/secondary", "neutral/700", "neutral/200", "Supporting text and inactive nav items."],
  ["text/tertiary", "neutral/600", "neutral/450", "Metadata, timestamps, column headers, descriptions. Readable (4.5:1) on every surface, hovered and selected rows included."],
  ["text/placeholder", "neutral/600", "neutral/450", "Placeholders in empty fields. As readable as text/tertiary (4.5:1). Disabled controls fade with opacity instead."],
  ["text/inverse", "neutral/0", "neutral/950", "Text on surface/inverse and on primary buttons."],
  ["text/selected", "brand/700", "brand/300", "Text on surface/selected; the live agent status line."],
  ["text/link", "brand/700", "brand/300", "Links in text and the link button. Violet means a link."],
  ["icon/default", "neutral/500", "neutral/500", "Nav and inline icons."],
  ["icon/selected", "brand/600", "brand/400", "Icon of the selected nav item."],
  ["border/hairline", "alpha/ink-6", "alpha/white-6", "The faint ring around white cards, the panel and dialogs. Use instead of borders. Figma: 1px outside stroke; code: box-shadow 0 0 0 1px."],
  ["border/control", "alpha/ink-8", "alpha/white-10", "Ring of outline buttons, the composer, popovers and menus. Figma: 1px outside stroke; code: box-shadow 0 0 0 1px."],
  ["border/input", "neutral/500", "neutral/600", "Form inputs (3:1 against the panel)."],
  ["focus/ring", "brand/500", "brand/400", "2px focus ring, 2px offset."],
  ["action/primary/bg", "neutral/950", "neutral/50", "Primary button. Black, not violet."],
  ["action/primary/bg-hover", "neutral/800", "neutral/200", "Primary button, hover."],
  ["action/primary/fg", "neutral/0", "neutral/950", "Label and icon on a primary button."],
  ["action/secondary/bg", "neutral/50", "neutral/850", "Grey secondary button."],
  ["action/secondary/bg-hover", "neutral/100", "neutral/800", "Grey secondary button, hover."],
  ["action/outline/bg", "neutral/0", "neutral/850", "White button on a tray (Retry, Sync now, Add people)."],
  ["action/outline/bg-hover", "neutral/50", "neutral/800", "Outline button, hover."],
  ["action/destructive/bg", "red/600", "red/600", "Destructive button (Delete, Remove access)."],
  ["action/destructive/bg-hover", "red/700", "red/700", "Destructive button, hover."],
  ["action/destructive/fg", "neutral/0", "neutral/0", "Label and icon on a destructive button."],
  ["accent/solid", "brand/600", "brand/400", "Progress fill, done checks, the send button."],
  ["accent/subtle", "brand/100", "brand/950", "Icon wells, source numbers, citation chips, quoted passages."],
  ["accent/on-subtle", "brand/700", "brand/300", "Text and icons on accent/subtle."],
  ["accent/on-solid", "brand/on-600", "brand/on-400", "Text and icons on accent/solid."],
  ["accent/track", "brand/150", "brand/950", "Unfilled part of a progress bar."],
  ["agent/from", "brand/400", "brand/300", "Agent tile gradient, start. Dark uses the light end of the ramp, like the logo and links."],
  ["agent/to", "brand/800", "brand/400", "Agent tile gradient, end."],
  ["agent/on", "neutral/0", "brand/950", "Text and icons on the agent gradient (agent tile, data set mark). White in Light; brand/950 ink in Dark, where the gradient is light."],
  ["logo/ink", "suvereo/ink", "suvereo/ink-on-dark", "Suvereo logo: the wordmark and the dark half of the symbol."],
  ["logo/accent", "brand/logo", "brand/logo-on-dark", "Suvereo logo: the accent half of the symbol and the dot. Follows the Brand mode; Suvereo keeps the logo pack's exact violet."],
  ...Object.entries({ success: "green", info: "blue", danger: "red", warning: "amber" }).flatMap(([status, ramp]) => [
    [`status/${status}/dot`, `${ramp}/600`, `${ramp}/400`, "Dot and icon."],
    [`status/${status}/text`, `${ramp}/700`, `${ramp}/400`, "Text, e.g. the reason under a status."],
    [`status/${status}/subtle`, `${ramp}/50`, `${ramp}/950`, "Background of small things: a badge."],
    [`status/${status}/surface`, `${ramp}/50`, `${ramp}/975`, "Background of large areas: an alert. Quieter than subtle in dark."],
    [`status/${status}/halo`, `${ramp}/100`, `${ramp}/900`, "3px ring around the dot."],
  ]),
];

export const space = [0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 64, 80];

export const radius = {
  none: 0, xs: 4, sm: 6, md: 8, lg: 10,
  xl: 12, "2xl": 16, "3xl": 20, "4xl": 24, full: 9999,
};

// [name, value it points to, use]
export const aliases = [
  ["gap/inline-xs", "space/4", "Icon to label, dot to status text."],
  ["gap/inline-sm", "space/8", "Between buttons, chips, tabs."],
  ["gap/inline-md", "space/12", "Tile to name in a row."],
  ["gap/stack-xs", "space/4", "Name to its metadata line."],
  ["gap/stack-sm", "space/8", "Label to field; title to description."],
  ["gap/stack-md", "space/16", "Between groups inside a section."],
  ["gap/stack-lg", "space/24", "Header to content."],
  ["gap/section", "space/40", "Between page sections."],
  ["padding/row-x", "space/12", "Inner horizontal padding of a list row."],
  ["padding/card", "space/20", "Padding of a card or detail panel."],
  ["padding/tray", "space/4", "Gap between a tray and the white list inside it."],
  ["padding/page-x", "space/32", "Page gutter inside the work panel."],
  ["padding/panel-inset", "space/8", "Gap between the work panel and the window edge."],
  ["radius/badge", "radius/sm", "Tags, step types, kbd."],
  ["radius/nav", "radius/md", "Sidebar items, list rows, small buttons."],
  ["radius/control", "radius/lg", "Buttons, inputs, tiles."],
  ["radius/card", "radius/xl", "White list card inside a tray; code blocks."],
  ["radius/tray", "radius/2xl", "Trays, detail panels, the work panel."],
  ["radius/hero", "radius/3xl", "Get started section."],
  ["radius/composer", "radius/4xl", "Chat composer."],
  ["radius/pill", "radius/full", "Avatars, dots, status badge."],
];

// [name, px, use]
export const sizes = [
  ["size/control-sm", 30, "Small button (row actions)."],
  ["size/control", 36, "Button, input, search field."],
  ["size/nav-item", 32, "Sidebar item."],
  ["size/row", 56, "List row on Overview."],
  ["size/table-row", 68, "Table row with a two-line cell."],
  ["size/tile", 34, "Icon tile in a row."],
  ["size/avatar", 30, "Avatar in the user menu."],
  ["size/topbar", 56, "Top bar of the work panel."],
  ["size/sidebar", 244, "Sidebar width."],
  ["size/content", 960, "Max width of page content."],
  ["size/chat-column", 640, "Width of the conversation column and composer."],
];

// [name, value, value with reduced motion, use]. Durations are in ms, distances in px.
export const motion = [
  ["duration/instant", 0, 0, "Focus ring, selection."],
  ["duration/fast", 100, 0, "Hover, press, colour change; exits of small surfaces."],
  ["duration/base", 150, 100, "Tooltip, popover and menu enter."],
  ["duration/moderate", 200, 100, "Dialog enter, collapsible, toast, list insert."],
  ["duration/slow", 300, 100, "Sheet, sidebar collapse, Sources panel, progress width."],
  ["duration/slower", 450, 0, "Run settles (finished/failed), new-row highlight."],
  ["duration/loop-pulse", 1600, 0, "Running dot pulse. Stops when reduced."],
  ["duration/loop-shimmer", 1400, 0, "Skeleton and the live agent label shimmer."],
  ["duration/loop-spin", 800, 1600, "Spinner. Slower, but kept, when reduced: it carries state."],
  ["duration/loop-caret", 1000, 0, "Streaming caret blink. Solid when reduced."],
  ["distance/xs", 2, 0, "Tooltip offset."],
  ["distance/sm", 4, 0, "Popover and menu enter."],
  ["distance/md", 8, 0, "Dialog enter."],
  ["distance/lg", 16, 0, "Toast enter."],
  ["scale/enter", 0.97, 1, "Starting scale of popovers and dialogs."],
];

export const easings = [
  ["easing/standard", "cubic-bezier(0.4, 0, 0.2, 1)", "On-screen changes: colour, size, collapsible, progress."],
  ["easing/enter", "cubic-bezier(0.2, 0.7, 0.2, 1)", "Things arriving: dialogs, popovers, toasts, rows."],
  ["easing/exit", "cubic-bezier(0.4, 0, 1, 1)", "Things leaving. Exits are faster than enters."],
  ["easing/emphasized", "cubic-bezier(0.6, 0, 0.3, 1)", "Large moves: sheet, sidebar, Sources panel."],
  ["easing/linear", "linear", "Loops only: spin, shimmer, indeterminate progress."],
];

export const fonts = [
  ["font/sans", "Geist", "Interface and agent answers."],
  ["font/mono", "Geist Mono", "IDs, durations, code, JSON."],
  ["font/display", "Questrial", "Sign-in and first run only. Never on working screens."],
];

// [name, use, layers]
export const shadows = [
  ["shadow/lift", "White list cards, outline buttons, code blocks. Pair with a 1px outside stroke: border/hairline (cards) or border/control (buttons).", [
    { offset: [0, 1], blur: 2, spread: 0, color: "#111116", opacity: 0.05 },
  ]],
  ["shadow/panel", "The inset work panel on the canvas. Pair with a 1px outside stroke: border/hairline.", [
    { offset: [0, 1], blur: 3, spread: 0, color: "#111116", opacity: 0.04 },
    { offset: [0, 12], blur: 32, spread: -18, color: "#111116", opacity: 0.12 },
  ]],
  ["shadow/raised", "Composer, popovers, menus, on surface/raised. Pair with a 1px outside stroke: border/control.", [
    { offset: [0, 1], blur: 2, spread: 0, color: "#111116", opacity: 0.04 },
    { offset: [0, 8], blur: 24, spread: -8, color: "#111116", opacity: 0.08 },
  ]],
  ["shadow/overlay", "Dialogs and sheets, on surface/raised. Pair with a 1px outside stroke: border/hairline.", [
    { offset: [0, 2], blur: 6, spread: 0, color: "#111116", opacity: 0.06 },
    { offset: [0, 24], blur: 48, spread: -16, color: "#111116", opacity: 0.2 },
  ]],
  ["shadow/button-primary", "Inner top highlight and 1px drop on a black primary button.", [
    { inset: true, offset: [0, 1], blur: 0, spread: 0, color: "#FFFFFF", opacity: 0.14 },
    { offset: [0, 1], blur: 2, spread: 0, color: "#111116", opacity: 0.25 },
  ]],
  ["shadow/agent-tile", "Inner highlight and a soft neutral drop on the agent tile.", [
    { inset: true, offset: [0, 1], blur: 0, spread: 0, color: "#FFFFFF", opacity: 0.25 },
    { offset: [0, 2], blur: 6, spread: -2, color: "#111116", opacity: 0.2 },
  ]],
];

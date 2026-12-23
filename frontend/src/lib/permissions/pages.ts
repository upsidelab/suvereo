import { PERMISSIONS } from "@/lib/permissions/codes.ts";

// Keys are URL segments, in the order of the sidebar. Holding any one of the codes opens the page.

export const DATA_SET_PAGES = {
  agents: [PERMISSIONS.AGENT.VIEW],
  chat: [PERMISSIONS.CONVERSATION.CONVERSE],
  conversations: [PERMISSIONS.CONVERSATION.CONVERSE, PERMISSIONS.CONVERSATION.VIEW_ALL],
  "agentic-executions": [PERMISSIONS.AGENTIC_EXECUTION.CREATE, PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL],
  "always-on-agents": [PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL],
  integrations: [PERMISSIONS.INTEGRATION.VIEW],
} as const;

/** Runs have conversations too, so their readers open one; the server decides which ones each person may read. */
export const CONVERSATION_READERS = [...DATA_SET_PAGES.conversations, ...DATA_SET_PAGES["agentic-executions"]] as const;

export const INSTANCE_PAGES = {
  "data-sets": [PERMISSIONS.DATA_SET.ADD, PERMISSIONS.DATA_SET.CHANGE, PERMISSIONS.DATA_SET.DELETE],
  users: [PERMISSIONS.USER.VIEW],
  "service-accounts": [PERMISSIONS.SERVICE_ACCOUNT.VIEW],
  roles: [PERMISSIONS.GLOBAL_ROLE.VIEW, PERMISSIONS.DATA_SET_ROLE.VIEW, PERMISSIONS.GROUP.VIEW],
} as const;

export function canOpenPage(codes: readonly string[], permissions: string[]): boolean {
  return codes.some((code) => permissions.includes(code));
}

export function firstPageOpenTo(pages: Record<string, readonly string[]>, permissions: string[]): string | undefined {
  return Object.keys(pages).find((page) => canOpenPage(pages[page], permissions));
}

import { PERMISSIONS } from "@/lib/permissions/codes.ts";

/**
 * Whoever holds any of these can use the always-on agents section. Ownership of an instance is not
 * checked here, only what a role grants, so an owner left with a single permission still sees their instances.
 */
export const ALWAYS_ON_SECTION_PERMISSIONS: string[] = [
  PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE,
  PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS,
  PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE,
  PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL,
];

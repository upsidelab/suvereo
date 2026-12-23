import { capitalized, joined } from "@/lib/text.ts";
import { Integration, IntegrationType } from "@/lib/types.ts";

type Purposes = Pick<IntegrationType, "syncable" | "provides_tools">;

/** "Brings content in", "Gives agents tools", or both. Null for a type that does neither. */
export function purposeOf({ syncable, provides_tools }: Purposes): string | null {
  const purposes = [syncable && "brings content in", provides_tools && "gives agents tools"].filter((purpose) => purpose !== false);
  if (purposes.length === 0) return null;
  return capitalized(joined(purposes, "and"));
}

/** Null when the integration already goes by the name of its type. */
export const typeNameOf = ({ name, type, integration_type_name }: Integration): string | null => {
  const typeName = integration_type_name ?? type;
  return typeName === name ? null : typeName;
};

export const isPluginMissing = (integration: Integration) => integration.integration_type_name === null;

export interface IntegrationProblem {
  label: string;
  detail: string;
}

/** What keeps an integration from working, as far as the server can tell today. */
export function problemOf(integration: Integration, canReconnect: boolean): IntegrationProblem | null {
  if (isPluginMissing(integration)) return { label: "Not working", detail: "Its plugin isn't installed" };
  if (!integration.needs_reconnect) return null;
  const detail = !canReconnect ? "Someone has to sign in again"
    : integration.provides_tools ? "Sign in again to keep its tools" : "Sign in again to keep it working";
  return { label: "Sign-in expired", detail };
}

export const hasProblem = (integration: Integration) => isPluginMissing(integration) || integration.needs_reconnect;

export const problemsFirst = (integrations: Integration[]) =>
  [...integrations.filter(hasProblem), ...integrations.filter((integration) => !hasProblem(integration))];

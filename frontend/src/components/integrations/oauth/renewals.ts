import { Config } from "../config-form/config-fields.ts";

/** By integration. A renewal goes on when its dialog closes, and most refresh tokens work only once. */
const running = new Map<number, Promise<Config>>();

/** Joins the renewal of this integration that is already on its way, if there is one. */
export function renewStored(integrationId: number, renew: () => Promise<Config>): Promise<Config> {
  const current = running.get(integrationId);
  if (current) return current;
  const renewal = renew().finally(() => running.delete(integrationId));
  running.set(integrationId, renewal);
  return renewal;
}

export async function renewalSettled(integrationId: number): Promise<void> {
  await running.get(integrationId)?.catch(() => undefined);
}

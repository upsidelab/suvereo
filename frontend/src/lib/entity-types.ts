import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { EntityType } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

let request: Promise<EntityType[]> | null = null;

/** The installed domain definitions decide the lists, so they are asked for once. */
export function loadEntityTypes(): Promise<EntityType[]> {
  request ??= api.entities().listTypes().catch((error: unknown) => {
    request = null;
    throw error;
  });
  return request;
}

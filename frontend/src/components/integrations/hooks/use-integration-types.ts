import { useCallback, useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { IntegrationType } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface IntegrationTypes {
  types: IntegrationType[];
  isLoading: boolean;
  hasFailed: boolean;
  retry: () => void;
}

/** The types that installed plugins bring. Only people who can add or change integrations may ask for them. */
export function useIntegrationTypes(isAllowed: boolean): IntegrationTypes {
  const [types, setTypes] = useState<IntegrationType[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  const load = useCallback(() => {
    setStatus("loading");
    api.integrations().listTypes().then(
      (loaded) => {
        setTypes(loaded);
        setStatus("ready");
      },
      () => setStatus("failed"),
    );
  }, []);

  useEffect(() => {
    if (isAllowed) load();
  }, [isAllowed, load]);

  return { types, isLoading: isAllowed && status === "loading", hasFailed: status === "failed", retry: load };
}

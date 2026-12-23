import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Integration } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

export type ListStatus = "loading" | "ready" | "failed" | "denied";

const isDenied = (error: unknown) => error instanceof ApiError && [403, 404].includes(error.response.status);

export function useIntegrations(dataSetId: number) {
  const [status, setStatus] = useState<ListStatus>("loading");
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const loaded = await api.integrations().list(dataSetId);
      if (request !== latestRequest.current) return;
      setIntegrations(loaded);
      setStatus("ready");
    } catch (error) {
      if (request !== latestRequest.current) return;
      // A list that is already shown stays when only a refresh of it fails.
      setStatus((current) => (isDenied(error) ? "denied" : current === "ready" ? current : "failed"));
    }
  }, [dataSetId]);

  useEffect(() => {
    load();
  }, [load]);

  const retry = () => {
    setStatus("loading");
    load();
  };

  /** Shows an integration that was just added or saved. */
  const put = (integration: Integration) => {
    setIntegrations((current) => current.some(({ id }) => id === integration.id)
      ? current.map((existing) => (existing.id === integration.id ? integration : existing))
      : [...current, integration]);
    load();
  };

  const remove = (id: number) => {
    setIntegrations((current) => current.filter((integration) => integration.id !== id));
    load();
  };

  return { status, integrations, retry, refresh: load, put, remove };
}

import { useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);

/** Whether the agent takes files; undefined until it answers. */
export function useAcceptsFiles(agentId: number) {
  const [acceptsFiles, setAcceptsFiles] = useState<boolean>();
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setHasFailed(false);
    api.agents().getAgentById(agentId)
      .then((agent) => isCurrent && setAcceptsFiles(agent.file_upload))
      .catch(() => isCurrent && setHasFailed(true));
    return () => {
      isCurrent = false;
    };
  }, [agentId, attempt]);

  return { acceptsFiles, hasFailed, retry: () => setAttempt((previous) => previous + 1) };
}

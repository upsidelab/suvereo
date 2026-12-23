import { useRef, useState } from "react";
import { toast } from "sonner";
import { ApiClient } from "@/lib/api.ts";
import { errorDetail, isNotFound } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Integration } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

export function useSync(dataSetId: number, onGone: () => void) {
  const { entityTypes } = useApplicationContext()!;
  const pending = useRef(new Set<number>());
  const [pendingIds, setPendingIds] = useState<number[]>([]);

  /** The server doesn't say when a sync ends, so this tells where to look. */
  const whereRecordsShow = `Records show up ${entityTypes?.length ? "under Data " : ""}as they come in.`;

  /** Undefined when a request for it is already out. */
  const start = async ({ id }: Integration) => {
    if (pending.current.has(id)) return undefined;
    pending.current.add(id);
    setPendingIds([...pending.current]);
    try {
      return await api.integrations().sync(dataSetId, id);
    } catch (error) {
      if (isNotFound(error)) onGone();
      throw error;
    } finally {
      pending.current.delete(id);
      setPendingIds([...pending.current]);
    }
  };

  const syncNow = async (integration: Integration) => {
    try {
      if (await start(integration)) toast.success("Sync started", { description: whereRecordsShow });
    } catch (error) {
      toast.error(`The sync of ${integration.name} didn't start`, {
        description: isNotFound(error) ? "It is no longer here." : errorDetail(error, "Try again in a moment."),
      });
    }
  };

  /** Says that an integration is saved and, when asked to sync it, whether that started too. */
  const reportSaved = async (integration: Integration, verb: "added" | "saved", shouldSync: boolean) => {
    const { name } = integration;
    const id = toast.success(`${name} ${verb}`, { description: shouldSync && "Starting the sync…" });
    if (!shouldSync) return;
    try {
      await start(integration);
      toast.success(`${name} ${verb}, sync started`, { id, description: whereRecordsShow });
    } catch {
      toast.error(`${name} is ${verb}, but its sync didn't start`, { id, description: "Choose Sync now in its menu to try again." });
    }
  };

  return { syncNow, isSyncing: (id: number) => pendingIds.includes(id), reportSaved };
}

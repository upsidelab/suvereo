import { useEffect, useState } from "react";
import { InstanceManageModal } from "@/components/always-on-agents/instance-manage-modal.tsx";
import { TerminateConfirmationModal } from "@/components/always-on-agents/terminate-confirmation-modal.tsx";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AlwaysOnInstance, AlwaysOnInstanceStatus } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface InstanceManagerProps {
  instance: AlwaysOnInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChanged: (status: AlwaysOnInstanceStatus) => void;
  onOwnersChanged?: () => void;
}

export function InstanceManager({ instance, open, onOpenChange, onStatusChanged, onOwnersChanged }: InstanceManagerProps) {
  const [status, setStatus] = useState(instance.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [terminateOpen, setTerminateOpen] = useState(false);

  useEffect(() => {
    setStatus(instance.status);
  }, [instance.id, instance.status]);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const control = async (action: "pause" | "resume" | "terminate") => {
    setBusy(true);
    setError(null);
    try {
      const updated = await api.alwaysOnAgents().control(instance.id, action);
      setStatus(updated.status);
      onStatusChanged(updated.status);
    } catch (controlError) {
      const detail = controlError instanceof ApiError ? (controlError.response.data as { detail?: string }).detail : null;
      setError(detail ?? "Something went wrong. Please try again.");
    } finally {
      setTerminateOpen(false);
      setBusy(false);
    }
  };

  return (
    <>
      <InstanceManageModal
        instance={{ ...instance, status }}
        open={open}
        onOpenChange={onOpenChange}
        busy={busy}
        error={error}
        onPause={() => control("pause")}
        onResume={() => control("resume")}
        onTerminate={() => setTerminateOpen(true)}
        onOwnersChanged={onOwnersChanged ?? (() => {})}
      />
      <TerminateConfirmationModal
        open={terminateOpen}
        onOpenChange={setTerminateOpen}
        onConfirm={() => control("terminate")}
        terminating={busy}
      />
    </>
  );
}

import { useState } from "react";
import { BanIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { ModalSection, ModalSections } from "@/components/roles/modal-sections.tsx";
import { InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { InstanceOwnersPanel } from "@/components/always-on-agents/instance-owners-panel.tsx";
import { AlwaysOnInstance, AlwaysOnInstanceStatus } from "@/lib/types.ts";

type Section = "owners" | "lifecycle";

const SECTIONS: readonly ModalSection<Section>[] = [
  { key: "owners", label: "Owners" },
  { key: "lifecycle", label: "Lifecycle" },
];

const STATUS_DESCRIPTIONS: Record<AlwaysOnInstanceStatus, string> = {
  running: "The agent processes incoming events as they arrive.",
  paused: "Events still queue, but the agent does not process them until you resume.",
  terminated: "The agent no longer processes events and cannot be restarted.",
};

export interface InstanceManageModalProps {
  instance: AlwaysOnInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  error: string | null;
  onPause: () => void;
  onResume: () => void;
  onTerminate: () => void;
  onOwnersChanged: () => void;
}

export function InstanceManageModal({
  instance,
  open,
  onOpenChange,
  busy,
  error,
  onPause,
  onResume,
  onTerminate,
  onOwnersChanged,
}: InstanceManageModalProps) {
  const [section, setSection] = useState<Section>("owners");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(92vw,36rem)] max-w-none">
        <DialogHeader>
          <DialogTitle>Manage {instance.alwaysOnAgentKey}</DialogTitle>
        </DialogHeader>
        <ModalSections sections={SECTIONS} active={section} onChange={setSection} />

        {/* Fixed height, so switching sections cannot resize the dialog. */}
        <div className="h-[min(50vh,26rem)] flex flex-col">
          {section === "owners" && (
            <>
              <p className="text-sm text-muted-foreground mb-4">
                Owners can push events to this instance, as well as manage it, as long as they have the
                required permissions (besides ownership, through Roles) to do so.
              </p>
              <InstanceOwnersPanel instanceId={instance.id} canManage onChanged={onOwnersChanged} />
            </>
          )}

          {section === "lifecycle" && (
            <div className="space-y-3">
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex items-center gap-3">
                <p className="text-sm font-medium">Status:</p>
                <InstanceStatusBadge status={instance.status} />
              </div>
              <p className="text-sm text-muted-foreground">{STATUS_DESCRIPTIONS[instance.status]}</p>

              {instance.status !== "terminated" && (
                <div className="flex items-center gap-3">
                  {instance.status === "running" ? (
                    <Button variant="outline" disabled={busy} onClick={onPause}>
                      <PauseIcon className="h-4 w-4" />Pause
                    </Button>
                  ) : (
                    <Button variant="outline" disabled={busy} onClick={onResume}>
                      <PlayIcon className="h-4 w-4" />Resume
                    </Button>
                  )}
                  <Button variant="destructive" disabled={busy} onClick={onTerminate}>
                    <BanIcon className="h-4 w-4" />Terminate
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

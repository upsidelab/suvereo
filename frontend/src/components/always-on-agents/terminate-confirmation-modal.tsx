import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface TerminateConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  terminating: boolean;
}

export function TerminateConfirmationModal({ open, onOpenChange, onConfirm, terminating }: TerminateConfirmationModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Terminate always-on agent</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm mb-2 font-medium">This action is irreversible: a terminated instance cannot be restarted.</p>
          <p className="text-sm">
            Once terminated, the instance rejects new events. Events already in the queue are no longer processed,
            but remain visible in the events list.
          </p>
        </div>
        <DialogFooter className="flex justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={terminating}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={terminating}>
            {terminating ? "Terminating..." : "Terminate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface StopConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  stopping: boolean;
}

export function StopConfirmationModal({ open, onOpenChange, onConfirm, stopping }: StopConfirmationModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Stop always-on agent</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm mb-2 font-medium">This action is irreversible: a stopped instance cannot be restarted.</p>
          <p className="text-sm">
            Once stopped, the instance rejects new events. Events already in the queue are no longer processed,
            but remain visible in the events list.
          </p>
        </div>
        <DialogFooter className="flex justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={stopping}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={stopping}>
            {stopping ? "Stopping..." : "Stop"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

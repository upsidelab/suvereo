import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";

export interface RevokeOwnAdminAccessDialogProps {
  open: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function RevokeOwnAdminAccessDialog({ open, onConfirm, onCancel }: RevokeOwnAdminAccessDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => { if (!next) onCancel(); }}
      title="Revoke your own admin access?"
      description={
        <p>
          This revokes your own admin access. You'll lose the Manage section immediately, and only another admin
          or a server shell can restore it.
        </p>
      }
      confirmLabel="Revoke my admin access"
      errorFallback="Could not revoke your admin access."
      onConfirm={onConfirm}
    />
  );
}

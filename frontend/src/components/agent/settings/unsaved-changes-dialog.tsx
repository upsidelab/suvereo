import { useCallback, useEffect, useRef } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

interface UnsavedChangesDialogProps {
  hasChanges: boolean;
  isSaving: boolean;
}

/** Asks before someone leaves the page with changes that aren't saved. While they are being saved, leaving waits for that. */
export function UnsavedChangesDialog({ hasChanges, isSaving }: UnsavedChangesDialogProps) {
  const isLeaving = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    // Once the session has ended, saving can't work anymore.
    hasChanges && nextLocation.pathname !== currentLocation.pathname && authenticationProviderInstance.isAuthenticated());

  useEffect(() => {
    if (blocker.state === "blocked" && !hasChanges) blocker.proceed();
  }, [blocker, hasChanges]);

  useBeforeUnload(useCallback((event) => {
    if (hasChanges) event.preventDefault();
  }, [hasChanges]));

  return (
    <ConfirmDialog
      open={blocker.state === "blocked" && hasChanges && !isSaving}
      onOpenChange={() => !isLeaving.current && blocker.reset?.()}
      title="Leave without saving?"
      description={<p>The changes you made to these settings will be lost.</p>}
      cancelLabel="Keep editing"
      confirmLabel="Discard changes"
      onConfirm={async () => {
        isLeaving.current = true;
        blocker.proceed?.();
      }}
    />
  );
}

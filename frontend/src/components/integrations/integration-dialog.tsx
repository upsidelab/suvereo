import { ReactNode, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog.tsx";

const FIRST_SETTING = "[data-settings] :is(input, textarea, button)";
export const CONNECT_BUTTON = "[data-connect]";

interface IntegrationDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** A selector of what gets the focus. Without a match, the dialog itself gets it. */
  firstFocus?: string;
  /** Gets what tells the dialog that it can't close for now. */
  children: (onPendingChange: (isPending: boolean) => void) => ReactNode;
}

export function IntegrationDialog({ isOpen, onOpenChange, firstFocus = FIRST_SETTING, children }: IntegrationDialogProps) {
  const [isPending, setIsPending] = useState(false);

  const focusFirst = (event: Event) => {
    const dialog = event.currentTarget as HTMLElement;
    event.preventDefault();
    (dialog.querySelector<HTMLElement>(firstFocus) ?? dialog).focus();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent
        closeDisabled={isPending}
        onOpenAutoFocus={focusFirst}
        className="flex max-h-[calc(100dvh-2rem)] flex-col focus:outline-none"
      >
        {children(setIsPending)}
      </DialogContent>
    </Dialog>
  );
}

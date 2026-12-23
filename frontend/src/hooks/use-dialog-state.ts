import { useState } from "react";

/** A dialog about one thing, which stays in it while the dialog fades out. */
export function useDialogState<T>() {
  const [state, setState] = useState<{ subject: T; count: number } | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  return {
    subject: state?.subject,
    /** A new one each time, so that nothing is left of the last time. */
    key: state?.count ?? 0,
    isOpen,
    open: (subject: T) => {
      setState((current) => ({ subject, count: (current?.count ?? 0) + 1 }));
      setIsOpen(true);
    },
    onOpenChange: setIsOpen,
  };
}

import { useEffect, useRef } from "react";

/** Gives a button its focus back, which it loses while it is disabled for the work it started. */
export function useReturnFocus(isPending: boolean) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !isPending && document.activeElement === document.body) {
      buttonRef.current?.focus();
    }
    wasPending.current = isPending;
  }, [isPending]);

  return buttonRef;
}

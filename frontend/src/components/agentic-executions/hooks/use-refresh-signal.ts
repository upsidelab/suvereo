import { useEffect, useState } from "react";
import { afterPause } from "@/lib/after-pause.ts";

const REFRESH_EVERY_MS = 5000;

/** Goes up every few seconds while it is enabled and the tab is visible, and at once when the tab comes back. */
export function useRefreshSignal(enabled: boolean): number {
  const [signal, setSignal] = useState(0);

  useEffect(
    () => (enabled ? afterPause(() => setSignal(signal + 1), REFRESH_EVERY_MS) : undefined),
    [enabled, signal],
  );

  return signal;
}

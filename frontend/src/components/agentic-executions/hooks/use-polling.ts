import { useCallback, useEffect, useState } from "react";
import { afterPause } from "@/lib/after-pause.ts";

const PAUSE_MS = 3000;

/**
 * Calls `load` now, and again a pause after each call ends for as long as it answers true.
 * Returns a function that starts over.
 */
export function usePolling(load: () => Promise<boolean>): () => void {
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let hasStopped = false;
    let cancelNext = () => {};

    const ask = async () => {
      const isMoreExpected = await load();
      if (!hasStopped && isMoreExpected) cancelNext = afterPause(ask, PAUSE_MS);
    };

    void ask();
    return () => {
      hasStopped = true;
      cancelNext();
    };
  }, [load, attempt]);

  return useCallback(() => setAttempt((previous) => previous + 1), []);
}

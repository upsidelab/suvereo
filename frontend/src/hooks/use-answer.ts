import { useCallback, useEffect, useState } from "react";

export interface Answer<T> {
  /** Null until it arrives. */
  value: T | null;
  /** Until the first answer. */
  isLoading: boolean;
  /** Asked again, with the last answer still there. */
  isRetrying: boolean;
  hasFailed: boolean;
  retry: () => void;
}

/** What a request brings. Null asks nothing; a new function asks again. */
export function useAnswer<T>(ask: (() => Promise<T>) | null): Answer<T> {
  const [answer, setAnswer] = useState<{ ask: () => Promise<T>; attempt: number; value: T | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ask) return;
    let isCurrent = true;
    ask().then(
      (value) => isCurrent && setAnswer({ ask, attempt, value }),
      (error: unknown) => {
        console.error(error);
        if (isCurrent) setAnswer({ ask, attempt, value: null });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [ask, attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  const current = answer?.ask === ask ? answer : null;
  const value = current?.value ?? null;
  return {
    value,
    isLoading: ask !== null && !current,
    isRetrying: current !== null && current.attempt !== attempt,
    hasFailed: current !== null && value === null,
    retry,
  };
}

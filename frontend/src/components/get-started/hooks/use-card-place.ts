import { useEffect, useState } from "react";

const GRACE_MS = 300;

/** Where the card goes: above the list when both are there, below it when it comes late, so the list never moves. */
export function useCardPlace(isListReady: boolean, isCardLoading: boolean): "above" | "below" | null {
  const [place, setPlace] = useState<"above" | "below" | null>(null);

  useEffect(() => {
    if (place || !isListReady) return;
    if (!isCardLoading) {
      setPlace("above");
      return;
    }
    const timer = setTimeout(() => setPlace("below"), GRACE_MS);
    return () => clearTimeout(timer);
  }, [place, isListReady, isCardLoading]);

  return place;
}

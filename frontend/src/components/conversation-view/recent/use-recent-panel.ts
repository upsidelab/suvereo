import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMediaQuery } from "@/hooks/use-media-query.ts";
import { readStored, writeStored } from "@/lib/storage.ts";

const STORAGE_KEY = "suvereo.recent-chats";
/** Below this the list would leave too little for the conversation. */
const HAS_ROOM = "(min-width: 1100px)";

export interface RecentPanelState {
  isBeside: boolean;
  isSheetOpen: boolean;
  show: () => void;
  hide: () => void;
  /** For the button that shows the list and the one that hides it: each takes the focus from the other. */
  toggleRef: (button: HTMLButtonElement | null) => void;
  returnFocus: () => void;
}

/** Whether the recent chats stand beside the conversation, which is remembered, or open over it in a sheet. */
export function useRecentPanel(): RecentPanelState {
  const hasRoom = useMediaQuery(HAS_ROOM);
  const { key: visit } = useLocation();
  const [isHidden, setIsHidden] = useState(() => readStored(STORAGE_KEY) === "hidden");
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement | null>(null);
  const wasToggled = useRef(false);

  useEffect(() => setIsSheetOpen(false), [visit, hasRoom]);

  const change = (shouldHide: boolean) => {
    if (!hasRoom) {
      setIsSheetOpen(!shouldHide);
      return;
    }
    wasToggled.current = true;
    setIsHidden(shouldHide);
    writeStored(STORAGE_KEY, shouldHide ? "hidden" : null);
  };

  const toggleRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    toggle.current = button;
    if (wasToggled.current) button.focus();
    wasToggled.current = false;
  }, []);

  return {
    isBeside: hasRoom && !isHidden,
    isSheetOpen,
    show: () => change(false),
    hide: () => change(true),
    toggleRef,
    returnFocus: () => toggle.current?.focus(),
  };
}

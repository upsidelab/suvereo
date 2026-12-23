/** Calls `act` after a pause. In a hidden tab it waits until the tab is back. Returns a way to cancel. */
export function afterPause(act: () => void, pauseMs: number): () => void {
  const actIfVisible = () => {
    if (document.hidden) return;
    cancel();
    act();
  };
  const cancel = () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", actIfVisible);
  };
  const timer = window.setTimeout(actIfVisible, pauseMs);
  document.addEventListener("visibilitychange", actIfVisible);
  return cancel;
}

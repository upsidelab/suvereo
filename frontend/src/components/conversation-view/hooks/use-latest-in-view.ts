import { type RefObject, useEffect, useRef } from "react";

const NEAR_THE_END_PX = 80;

/** Keeps the end of a conversation in view as it grows, until the person scrolls up or opens something in it. */
export function useLatestInView(
  scrollerRef: RefObject<HTMLElement>,
  contentRef: RefObject<HTMLElement>,
  turnCount: number,
): void {
  const isFollowing = useRef(true);

  useEffect(() => {
    isFollowing.current = true;
  }, [turnCount]);

  useEffect(() => {
    const content = contentRef.current;
    const scroller = scrollerRef.current;
    if (!content || !scroller) return;

    const follow = () => {
      if (isFollowing.current) scroller.scrollTo(0, scroller.scrollHeight);
    };
    let lastTop = scroller.scrollTop;
    const checkPosition = () => {
      const hasMovedUp = scroller.scrollTop < lastTop;
      lastTop = scroller.scrollTop;
      if (scroller.scrollHeight - lastTop - scroller.clientHeight < NEAR_THE_END_PX) {
        isFollowing.current = true;
      } else if (hasMovedUp) {
        // Being far from the end isn't enough: more words may have come since the last scroll to it.
        isFollowing.current = false;
      }
    };
    const stopFollowing = () => {
      isFollowing.current = false;
    };

    const observer = new ResizeObserver(follow);
    observer.observe(content);
    // It gets shorter when the message being written grows, or a phone shows its keyboard.
    observer.observe(scroller);
    scroller.addEventListener("scroll", checkPosition, { passive: true });
    content.addEventListener("click", stopFollowing);
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", checkPosition);
      content.removeEventListener("click", stopFollowing);
    };
  }, [scrollerRef, contentRef]);
}

import { type RefObject, useEffect, useRef } from "react";

const NEAR_THE_END_PX = 80;

/** Keeps the end of a conversation in view as it grows, until the person scrolls up or opens something in it. */
export function useLatestInView(contentRef: RefObject<HTMLElement>, turnCount: number): void {
  const isFollowing = useRef(true);

  useEffect(() => {
    isFollowing.current = true;
  }, [turnCount]);

  useEffect(() => {
    const content = contentRef.current;
    const scroller = document.getElementById("content");
    if (!content || !scroller) return;

    const follow = () => {
      if (isFollowing.current) scroller.scrollTo(0, scroller.scrollHeight);
    };
    const checkPosition = () => {
      isFollowing.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR_THE_END_PX;
    };
    const stopFollowing = () => {
      isFollowing.current = false;
    };

    const observer = new ResizeObserver(follow);
    observer.observe(content);
    scroller.addEventListener("scroll", checkPosition, { passive: true });
    content.addEventListener("click", stopFollowing);
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", checkPosition);
      content.removeEventListener("click", stopFollowing);
    };
  }, [contentRef]);
}

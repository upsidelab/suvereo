import { type ReactNode, useRef } from "react";
import { ChatColumn } from "./chat-column.tsx";
import { useLatestInView } from "./hooks/use-latest-in-view.ts";

export interface MessagesProps {
  turnCount: number;
  children: ReactNode;
}

/** The part of a chat that scrolls, on its own, so that the composer stays in place. */
export function Messages({ turnCount, children }: MessagesProps) {
  const scrollerRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useLatestInView(scrollerRef, contentRef, turnCount);

  return (
    <section
      ref={scrollerRef}
      aria-label="Messages"
      tabIndex={0}
      className="h-full overflow-y-auto outline-none md:[scrollbar-gutter:stable_both-edges] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <ChatColumn>
        <div ref={contentRef} className="space-y-8 pb-8 pt-6">{children}</div>
      </ChatColumn>
    </section>
  );
}

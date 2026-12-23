import { useMemo } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { cn } from "@/lib/utils.ts";
import { fadeEnding } from "./fade-ending.ts";
import styles from "./markdown.module.css";

export interface MarkdownProps {
  text: string;
  /** "writing" while more words come, "cut" when the rest never will. */
  ending?: "writing" | "cut";
}

export function Markdown({ text, ending }: MarkdownProps) {
  const html = useMemo(() => {
    const clean = DOMPurify.sanitize(marked.parse(text, { async: false }));
    return ending === "cut" ? fadeEnding(clean) : clean;
  }, [text, ending]);

  return (
    <div
      className={cn(styles.markdown, ending === "writing" && styles.writing)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

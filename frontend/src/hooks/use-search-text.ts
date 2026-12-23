import { useEffect, useRef, useState } from "react";

const PAUSE_MS = 300;

/** The text of a search field. It is sent after a pause in typing, and follows `search` when something else changes it. */
export function useSearchText(search: string, onSearch: (words: string) => void) {
  const [text, setText] = useState(search);
  const sent = useRef(search);
  const send = useRef(onSearch);
  send.current = onSearch;

  useEffect(() => {
    if (search === sent.current) return;
    sent.current = search;
    setText(search);
  }, [search]);

  useEffect(() => {
    const words = text.trim();
    if (words === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = words;
      send.current(words);
    }, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return [text, setText] as const;
}

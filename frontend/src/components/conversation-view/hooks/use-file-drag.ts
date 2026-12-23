import { useEffect, useState } from "react";

/** Whether files are being dragged over the page. */
export function useFileDrag(enabled: boolean) {
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const start = (event: DragEvent) => {
      event.preventDefault();
      setIsDragging(true);
    };
    const end = () => setIsDragging(false);
    const leave = (event: DragEvent) => {
      event.preventDefault();
      if (!event.relatedTarget || event.relatedTarget === document.documentElement) end();
    };

    document.body.addEventListener("dragover", start);
    document.body.addEventListener("dragleave", leave);
    document.body.addEventListener("dragend", end);
    window.addEventListener("blur", end);
    return () => {
      document.body.removeEventListener("dragover", start);
      document.body.removeEventListener("dragleave", leave);
      document.body.removeEventListener("dragend", end);
      window.removeEventListener("blur", end);
      end();
    };
  }, [enabled]);

  return { isDragging, stopDragging: () => setIsDragging(false) };
}

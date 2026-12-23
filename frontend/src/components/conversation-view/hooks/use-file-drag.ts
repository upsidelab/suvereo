import { useEffect, useState } from "react";

/** Whether files are being dragged over the page. */
export function useFileDrag(isEnabled: boolean): boolean {
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isEnabled) return;

    const start = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      setIsDragging(true);
    };
    const end = () => setIsDragging(false);
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget || event.relatedTarget === document.documentElement) end();
    };

    document.addEventListener("dragover", start);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", end);
    window.addEventListener("blur", end);
    return () => {
      document.removeEventListener("dragover", start);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", end);
      window.removeEventListener("blur", end);
      end();
    };
  }, [isEnabled]);

  return isDragging;
}

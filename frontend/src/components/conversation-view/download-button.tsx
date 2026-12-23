import { DownloadIcon } from "lucide-react";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";

export interface DownloadButtonProps {
  filename: string;
  onDownload: (filename: string) => void;
}

export function DownloadButton({ filename, onDownload }: DownloadButtonProps) {
  return (
    <ButtonWithTooltip
      type="button"
      variant="ghost"
      size="icon-sm"
      tooltip={`Download ${filename}`}
      onClick={() => onDownload(filename)}
      className="shrink-0"
    >
      <DownloadIcon />
    </ButtonWithTooltip>
  );
}

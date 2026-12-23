import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";

export interface ImageDialogProps {
  filename: string;
  url: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDownload: (filename: string) => void;
}

export function ImageDialog({ filename, url, isOpen, onOpenChange, onDownload }: ImageDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-[min(56rem,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle className="truncate leading-8">{filename}</DialogTitle>
        </DialogHeader>
        <img
          src={url}
          alt={filename}
          className="mx-auto max-h-[calc(100dvh-14rem)] max-w-full rounded-control object-contain"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onDownload(filename)}>
            <DownloadIcon />
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

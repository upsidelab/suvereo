import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { joined } from "@/lib/text.ts";
import { useSupportedFileExtensions } from "@/lib/use-supported-file-extensions.ts";
import { acceptedTypes, describeTypes } from "../file-types.ts";
import { useFileDrag } from "./use-file-drag.ts";
import { useUploads } from "./use-uploads.ts";

export interface AttachmentsOptions {
  conversationId?: number;
  agentId?: number;
  isEnabled: boolean;
}

/** The files of the message being written, and the ways to add them. */
export function useAttachments({ conversationId, agentId, isEnabled }: AttachmentsOptions) {
  const { supportedExtensions } = useSupportedFileExtensions();
  const canAttach = isEnabled && supportedExtensions.length > 0;
  const types = describeTypes(supportedExtensions);
  const uploads = useUploads(conversationId, agentId);
  const isDragging = useFileDrag(canAttach);
  const [error, setError] = useState<string | null>(null);

  const { getRootProps, getInputProps, open } = useDropzone({
    accept: acceptedTypes(supportedExtensions),
    disabled: !canAttach,
    noClick: true,
    noKeyboard: true,
    onDrop: (accepted, rejected) => {
      const names = rejected.map(({ file }) => file.name);
      setError(names.length > 0 ? `${joined(names, "and")} can't be attached. Use ${types}.` : null);
      uploads.add(accepted);
    },
  });

  return { ...uploads, canAttach, types, isDragging, error, setError, getRootProps, getInputProps, openPicker: open };
}

export type Attachments = ReturnType<typeof useAttachments>;

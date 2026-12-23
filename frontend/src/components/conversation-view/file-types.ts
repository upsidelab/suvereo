import type { Accept } from "react-dropzone";
import { joined } from "@/lib/text.ts";

const MIME_TYPES: Record<string, string> = {
  ".txt": "text/plain",
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

/** What the file picker and the drop zone take, from the server's list of extensions. */
export const acceptedTypes = (extensions: string[]): Accept =>
  Object.fromEntries(extensions.flatMap((extension) => (MIME_TYPES[extension] ? [[MIME_TYPES[extension], []]] : [])));

/** ".jpeg" is left out, because it is a JPG to people. */
export const describeTypes = (extensions: string[]): string =>
  joined(extensions.filter((extension) => extension !== ".jpeg").map((extension) => extension.slice(1).toUpperCase()), "or");

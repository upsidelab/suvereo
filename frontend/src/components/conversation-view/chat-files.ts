import type { OutgoingMessage } from "./outgoing-message.ts";
import type { ChatFile, Turn } from "./turns.ts";

const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "svg"];

export function toChatFile(filename: string, id: number | null): ChatFile {
  const dot = filename.lastIndexOf(".");
  return {
    name: dot > 0 ? filename.slice(0, dot) : filename,
    extension: dot > 0 ? filename.slice(dot + 1) : "",
    id,
    isGone: false,
  };
}

export const sentFiles = ({ files }: OutgoingMessage): ChatFile[] =>
  files.map(({ file }) => toChatFile(file.name, null));

export const fullFileName = ({ name, extension }: ChatFile): string => (extension ? `${name}.${extension}` : name);

export const isImageFile = ({ extension }: ChatFile): boolean => IMAGE_EXTENSIONS.includes(extension.toLowerCase());

/** "PDF", "1.2 MB" and the like, on one line. */
export const describeFile = (...parts: (string | false | undefined)[]): string => parts.filter(Boolean).join(" · ");

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = bytes / 1024;
  return kilobytes < 1024 ? `${Math.round(kilobytes)} KB` : `${(kilobytes / 1024).toFixed(1)} MB`;
}

/** An agent's file saved again under the same name is a new version; the earlier ones stay. */
export function fileVersions(turns: Turn[]): Map<ChatFile, number> {
  const latest = new Map<string, number>();
  const versions = new Map<ChatFile, number>();
  for (const file of turns.flatMap(({ files }) => files)) {
    const name = fullFileName(file);
    const version = (latest.get(name) ?? 0) + 1;
    latest.set(name, version);
    versions.set(file, version);
  }
  return versions;
}

import type { FileMessageProps, MessageProps } from "@/components/conversation-view/chat-session.tsx";

export type AttachedFile = {
  id: number;
  filename: string;
  source: "user" | "agent";
};

const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "svg"];

export const toFileMessage = (file: AttachedFile): FileMessageProps => {
  const dot = file.filename.lastIndexOf(".");
  return {
    id: null,
    type: "file",
    file_name: dot > 0 ? file.filename.slice(0, dot) : file.filename,
    file_type: dot > 0 ? file.filename.slice(dot + 1) : "",
    file_id: file.id,
    file_source: file.source,
  };
};

export const fullFileName = (message: FileMessageProps): string =>
  message.file_type ? `${message.file_name}.${message.file_type}` : message.file_name;

export const isImageFile = (message: FileMessageProps): boolean =>
  IMAGE_EXTENSIONS.includes(message.file_type.toLowerCase());

export const isAgentFile = (message: MessageProps): boolean =>
  message.type === "file" && message.file_source === "agent";

// An agent file saved again under the same name is a new version; earlier versions stay in the history.
export const fileVersions = (messages: MessageProps[]): number[] => {
  const seen = new Map<string, number>();
  return messages.map((message) => {
    if (message.type !== "file" || !isAgentFile(message)) {
      return 0;
    }
    const name = fullFileName(message);
    const version = (seen.get(name) ?? 0) + 1;
    seen.set(name, version);
    return version;
  });
};

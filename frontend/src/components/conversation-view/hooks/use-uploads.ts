import { useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import type { UploadedFile } from "../outgoing-message.ts";

const api = new ApiClient(authenticationProviderInstance);
const MAX_CHECKS = 30;
const CHECK_EVERY_MS = 1000;

let addedFiles = 0;

async function waitForFileId(taskId: string): Promise<number> {
  for (let check = 0; check < MAX_CHECKS; check += 1) {
    const { status, result } = await api.conversations().getFileUploadStatus(taskId);
    if (status === "SUCCESS" && result?.file_id) return result.file_id;
    if (status === "SUCCESS" || status === "FAILURE") break;
    await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
  }
  throw new Error("The file wasn't uploaded");
}

/** The files of the message being written, uploaded as soon as they are added. */
export function useUploads(conversationId: number | undefined, agentId: number | undefined) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  // A file needs a conversation, so the first file of a new chat starts it.
  const startedConversation = useRef<Promise<number>>();

  const startConversation = () => {
    startedConversation.current ??= api.conversations().createConversation(agentId!).catch((error) => {
      startedConversation.current = undefined;
      throw error;
    });
    return startedConversation.current;
  };

  const upload = async ({ id, file }: UploadedFile) => {
    const change = (changes: Partial<UploadedFile>) =>
      setFiles((previous) => previous.map((other) => (other.id === id ? { ...other, ...changes } : other)));
    try {
      const target = conversationId ?? await startConversation();
      const { task_id: taskId } = await api.conversations().uploadFile(target, file);
      change({ status: "uploaded", fileId: await waitForFileId(taskId) });
    } catch {
      change({ status: "failed" });
    }
  };

  const add = (added: File[]) => {
    const uploads = added.map<UploadedFile>((file) => ({
      id: String(addedFiles++),
      file,
      preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      status: "uploading",
    }));
    setFiles((previous) => [...previous, ...uploads]);
    uploads.forEach((file) => void upload(file));
  };

  // The files went to a conversation with the agent chosen before, so another one needs them again.
  const agentOfFiles = useRef(agentId);
  const startOver = () => {
    agentOfFiles.current = agentId;
    startedConversation.current = undefined;
    setFiles([]);
    add(files.map(({ file }) => file));
  };
  useEffect(() => {
    if (agentOfFiles.current !== agentId) startOver();
  });

  const remove = (id: string) => setFiles((previous) => previous.filter((file) => file.id !== id));

  return { files, add, remove, replace: setFiles, startedConversation };
}

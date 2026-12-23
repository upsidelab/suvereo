export interface UploadedFile {
  id: string;
  file: File;
  preview?: string;
  status: "uploading" | "uploaded" | "failed";
  /** The server's id, once it is uploaded. */
  fileId?: number;
}

export interface OutgoingMessage {
  text: string;
  files: UploadedFile[];
}

/** A message that couldn't be sent. The composer gives it back to the person. */
export interface UnsentMessage {
  message: OutgoingMessage;
  reason: string;
}

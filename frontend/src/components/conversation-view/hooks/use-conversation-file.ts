import { useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);
// Revoking right after click() can cancel the download before the browser reads the blob.
const REVOKE_DELAY_MS = 60_000;

export function useConversationFile(conversationId: number, fileId: number | null | undefined, preview: boolean) {
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [downloadFailed, setDownloadFailed] = useState(false);

  useEffect(() => {
    if (!preview || !fileId) {
      return;
    }

    let objectUrl: string | undefined;
    let cancelled = false;
    api.conversations().getFile(conversationId, fileId)
      .then((blob) => {
        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        }
      })
      .catch(() => setPreviewUrl(undefined));

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        setPreviewUrl(undefined);
      }
    };
  }, [conversationId, fileId, preview]);

  const download = async (filename: string) => {
    if (!fileId) {
      return;
    }

    try {
      const url = previewUrl ?? URL.createObjectURL(await api.conversations().getFile(conversationId, fileId));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      if (url !== previewUrl) {
        setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
      }
      setDownloadFailed(false);
    } catch {
      setDownloadFailed(true);
    }
  };

  return { previewUrl, download, downloadFailed };
}

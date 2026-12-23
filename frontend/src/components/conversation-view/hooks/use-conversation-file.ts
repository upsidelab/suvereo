import { useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);
// Revoking right after click() can cancel the download before the browser reads the blob.
const REVOKE_DELAY_MS = 60_000;

export function useConversationFile(conversationId: number | null, fileId: number | null, preview: boolean) {
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [previewFailed, setPreviewFailed] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  useEffect(() => {
    if (!preview || !conversationId || !fileId) {
      return;
    }

    setPreviewFailed(false);
    let objectUrl: string | undefined;
    let cancelled = false;
    api.conversations().getFile(conversationId, fileId)
      .then((blob) => {
        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        }
      })
      .catch(() => !cancelled && setPreviewFailed(true));

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        setPreviewUrl(undefined);
      }
    };
  }, [conversationId, fileId, preview]);

  const download = async (filename: string) => {
    if (!conversationId || !fileId) {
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

  return { previewUrl, previewFailed, download, downloadFailed };
}

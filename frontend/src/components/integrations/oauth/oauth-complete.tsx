import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { AuthHeading } from "@/components/util/auth-layout.tsx";
import { Illustration, IllustrationScene } from "@/components/util/illustration.tsx";
import { OAUTH_CHANNEL, OAuthMessage, OAuthOutcome, readOutcome } from "./oauth-channel.ts";

interface Page {
  scene: IllustrationScene;
  title: string;
  text: string;
}

/** Without a state the form hears nothing, so the page can't send people there for the reason. */
function pageFor(outcome: OAuthOutcome | null, hasState: boolean): Page {
  switch (outcome) {
    case "connected":
      return {
        scene: "connected",
        title: "Back to Suvereo",
        text: "Sign-in is done. This window closes by itself; if it stays open, close it and finish in the integration form.",
      };
    case "failed":
      return {
        scene: "something-went-wrong",
        title: "Couldn't connect",
        text: hasState
          ? "The sign-in didn't finish, so nothing was connected. Close this window; the integration form says why and lets you press Connect again."
          : "The sign-in couldn't be handed back to the integration form, so nothing was connected. Close this window and press Connect again.",
      };
    case "expired":
      return {
        scene: "something-went-wrong",
        title: "This sign-in link has expired",
        text: "It was already used, or it was opened too late. Close this window and press Connect again in the integration form.",
      };
    default:
      return {
        scene: "connected",
        title: "Back to Suvereo",
        text: "You can close this window and go on in the integration form.",
      };
  }
}

export function OAuthComplete() {
  const [searchParams] = useSearchParams();
  const state = searchParams.get("state");
  const outcome = readOutcome(searchParams.get("outcome"));
  const { scene, title, text } = pageFor(outcome, !!state);
  const [isStillOpen, setIsStillOpen] = useState(false);

  useEffect(() => {
    if (!state) return;
    const message: OAuthMessage = { state };
    const channel = new BroadcastChannel(OAUTH_CHANNEL);
    channel.postMessage(message);
    channel.close();
    window.close();
  }, [state]);

  const close = () => {
    window.close();
    setIsStillOpen(true);
  };

  return (
    <>
      <Illustration scene={scene} className="size-28" />
      <AuthHeading title={title}>
        <p>{text}</p>
      </AuthHeading>
      <div className="flex flex-col gap-2">
        <Button onClick={close}>Close this window</Button>
        <p role="status" className="text-small text-fg-tertiary empty:hidden">
          {isStillOpen && "The browser keeps this window open. Close it yourself."}
        </p>
      </div>
    </>
  );
}

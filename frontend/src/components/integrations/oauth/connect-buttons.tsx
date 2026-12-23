import { useEffect } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { useReturnFocus } from "@/lib/use-return-focus.ts";
import { cn } from "@/lib/utils.ts";
import { OAuthConnection } from "./use-oauth-connection.ts";

interface ConnectButtonsProps {
  connection: OAuthConnection;
  /** There is an address to sign in to. */
  canConnect: boolean;
  /** There is a token that can be renewed without signing in. */
  canRenew: boolean;
  /** The form is being saved. */
  isLocked: boolean;
}

export function ConnectButtons({ connection: { state, isBusy, connect, renew }, canConnect, canRenew, isLocked }: ConnectButtonsProps) {
  const connectRef = useReturnFocus(state.status === "connecting");
  const renewRef = useReturnFocus(state.status === "renewing");

  // The dialog keeps the focus itself while it waits for this button.
  useEffect(() => {
    if (document.activeElement?.getAttribute("role") === "dialog") connectRef.current?.focus();
  }, [connectRef]);

  const message = "message" in state
    ? state.message
    : state.status === "connecting" ? "Finish signing in in the other window." : "Sign in to fill in the token.";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button ref={connectRef} type="button" variant="outline" size="sm" data-connect="" disabled={!canConnect || isBusy || isLocked} onClick={connect}>
          {state.status === "connecting" && <Spinner />}
          {state.status === "connecting" ? "Waiting for the sign-in…" : "Connect"}
        </Button>
        {canRenew && (
          <Button ref={renewRef} type="button" variant="outline" size="sm" disabled={isBusy || isLocked} onClick={renew}>
            {state.status === "renewing" && <Spinner />}
            Renew token
          </Button>
        )}
      </div>
      <p
        role="status"
        className={cn(
          "break-words text-small text-fg-tertiary",
          state.status === "failed" && "text-status-danger-text",
          state.status === "connected" && "text-status-success-text",
          state.status === "outdated" && "text-status-warning-text",
        )}
      >
        {message}
      </p>
    </div>
  );
}

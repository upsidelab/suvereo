import { OAUTH_CHANNEL, OAuthMessage } from "./oauth-channel.ts";
import { SignInProblem } from "./sign-in-problem.ts";

const CHECK_EVERY_MS = 500;
/** The window can close itself a moment before its message arrives. */
const CHECKS_BEFORE_CLOSED = 4;

/** Null when the browser blocks it. Has to be called right from the click. */
export const openSignInWindow = () => window.open("", "_blank", "width=600,height=760");

/** Tells when the window is gone. Returns what stops watching it. */
export function watchClosed(signInWindow: Window, onClosed: () => void): () => void {
  let closedChecks = 0;
  const check = window.setInterval(() => {
    if (!signInWindow.closed || ++closedChecks < CHECKS_BEFORE_CLOSED) return;
    window.clearInterval(check);
    onClosed();
  }, CHECK_EVERY_MS);
  return () => window.clearInterval(check);
}

interface WaitOptions {
  state: string;
  expiresInMs: number;
  signal: AbortSignal;
}

/** Waits until the page that the sign-in ends on says that it is back. */
export function waitForSignIn({ state, expiresInMs, signal }: WaitOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const channel = new BroadcastChannel(OAUTH_CHANNEL);

    const stop = () => {
      channel.close();
      window.clearTimeout(giveUp);
      signal.removeEventListener("abort", onAbort);
    };
    const fail = (reason: unknown) => {
      stop();
      reject(reason);
    };
    const onAbort = () => fail(signal.reason);

    const giveUp = window.setTimeout(
      () => fail(new SignInProblem("The sign-in took too long. Press Connect to try again.")),
      expiresInMs,
    );
    signal.addEventListener("abort", onAbort);
    channel.onmessage = ({ data }: MessageEvent<Partial<OAuthMessage>>) => {
      if (data.state !== state) return;
      stop();
      resolve();
    };
  });
}

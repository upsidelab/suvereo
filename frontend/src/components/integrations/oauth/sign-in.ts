import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Config } from "../config-form/config-fields.ts";
import { refusal, SignInProblem } from "./sign-in-problem.ts";
import { waitForSignIn, watchClosed } from "./sign-in-window.ts";

const api = new ApiClient(authenticationProviderInstance);

/** For the server to find out how to sign in, or to say how it went. */
const ANSWER_WITHIN_MS = 60_000;
const UNFINISHED = "The sign-in didn't finish, so nothing was connected. Press Connect to try again.";

interface SignInOptions {
  dataSetId: number;
  type: string;
  config: Config;
  signInWindow: Window;
  signal: AbortSignal;
}

export type SignInResult =
  | { isNeeded: true; settings: Config }
  | { isNeeded: false; reason?: string };

/** Sends the window to the other system to sign in, and brings back the settings that come out of it. */
export async function signIn({ dataSetId, type, config, signInWindow, signal }: SignInOptions): Promise<SignInResult> {
  const attempt = new AbortController();
  const stopped = AbortSignal.any([signal, attempt.signal]);
  const answerInTime = () => AbortSignal.any([stopped, AbortSignal.timeout(ANSWER_WITHIN_MS)]);
  const stopWatching = watchClosed(signInWindow, () => {
    attempt.abort(new SignInProblem("The window was closed before the sign-in finished. Press Connect to try again."));
  });
  try {
    const started = await api.integrations().startOAuth(dataSetId, type, config, answerInTime());
    stopped.throwIfAborted();
    const { authorizationUrl, state, expiresInMs } = started;
    if (!started.authorizationRequired || !authorizationUrl || !state) return { isNeeded: false, reason: started.detail };
    if (!/^https?:\/\//i.test(authorizationUrl)) throw new SignInProblem("The server gave no web address to sign in at.");

    const back = waitForSignIn({ state, expiresInMs, signal: stopped });
    signInWindow.location.href = authorizationUrl;
    await back;
    stopWatching();

    const result = await api.integrations().getOAuthResult(state, answerInTime());
    if (result.error) throw refusal(result.error);
    if (!result.config) throw new SignInProblem(UNFINISHED);
    return { isNeeded: true, settings: result.config };
  } finally {
    stopWatching();
  }
}

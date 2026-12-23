import { useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Config } from "../config-form/config-fields.ts";
import { renewStored } from "./renewals.ts";
import { signIn } from "./sign-in.ts";
import { signInProblem } from "./sign-in-problem.ts";
import { openSignInWindow } from "./sign-in-window.ts";

const api = new ApiClient(authenticationProviderInstance);

type ConnectionState =
  | { status: "idle" | "connecting" | "renewing" }
  | { status: "connected" | "notNeeded" | "failed"; message: string }
  /** The address was changed after signing in. */
  | { status: "outdated"; message: string };

export interface OAuthConnection {
  state: ConnectionState;
  isBusy: boolean;
  connect: () => Promise<void>;
  renew: () => Promise<void>;
}

interface OAuthConnectionOptions {
  dataSetId: number;
  type: string;
  /** Where to sign in, as it is in the form now. */
  address: string;
  /** The button that keeps the token: "Save" */
  saveLabel: string;
  /** The integration whose stored token gets renewed. Absent when the token in the form isn't saved. */
  stored?: { integrationId: number; loadConfig: () => Promise<Config> };
  /** Holds the token that gets renewed when it isn't stored. */
  config: Config;
  /** What the form holds now. */
  currentConfig: () => Config;
  /** Takes the token and what comes with it. */
  onSettings: (settings: Config, isStored: boolean) => void;
  /** The server has stored the renewed settings. */
  onRenewed?: (settings: Config) => void;
}

const stateForNewAddress = ({ status }: ConnectionState): ConnectionState => (status === "connected"
  ? { status: "outdated", message: "The token is for the earlier address. Press Connect to sign in to this one." }
  : { status: "idle" });

/** Gets the token of an integration by signing in to the other system, or renews it. */
export function useOAuthConnection({
  dataSetId, type, address, saveLabel, stored, config, currentConfig, onSettings, onRenewed,
}: OAuthConnectionOptions): OAuthConnection {
  const [latest, setLatest] = useState<{ state: ConnectionState; address: string }>({ state: { status: "idle" }, address });
  const setState = (state: ConnectionState) => setLatest({ state, address });
  const state = latest.address === address ? latest.state : stateForNewAddress(latest.state);
  const attempt = useRef<AbortController | null>(null);

  useEffect(() => () => attempt.current?.abort(), []);

  const begin = () => {
    attempt.current?.abort();
    attempt.current = new AbortController();
    return attempt.current.signal;
  };

  const connect = async () => {
    const signInWindow = openSignInWindow();
    if (!signInWindow) {
      setState({ status: "failed", message: "Your browser blocked the sign-in window. Allow pop-ups for this site, or paste a token yourself." });
      return;
    }
    const signal = begin();
    signal.addEventListener("abort", () => signInWindow.close());
    setState({ status: "connecting" });
    try {
      const result = await signIn({ dataSetId, type, config: currentConfig(), signInWindow, signal });
      if (signal.aborted) return;
      if (result.isNeeded) {
        onSettings(result.settings, false);
        setState({ status: "connected", message: `Connected. The token is filled in; press ${saveLabel} to keep it.` });
      } else {
        setState({ status: "notNeeded", message: result.reason ?? "This server needs no token." });
      }
    } catch (error) {
      if (signal.aborted) return;
      setState({ status: "failed", message: signInProblem(error, "The sign-in didn't work. Check your connection and try again.") });
    } finally {
      signInWindow.close();
    }
  };

  const renew = async () => {
    const signal = begin();
    setState({ status: "renewing" });
    try {
      const settings = stored
        ? await renewStored(stored.integrationId, async () =>
          // The server may have renewed the stored token since the form was opened.
          api.integrations().refreshOAuth(dataSetId, type, await stored.loadConfig(), stored.integrationId))
        : await api.integrations().refreshOAuth(dataSetId, type, config);
      // Also when the dialog is closed by now.
      if (stored) onRenewed?.(settings);
      if (signal.aborted) return;
      onSettings(settings, !!stored);
      setState({
        status: "connected",
        message: stored ? "The token is renewed and saved." : `The token is renewed; press ${saveLabel} to keep it.`,
      });
    } catch (error) {
      if (signal.aborted) return;
      setState({ status: "failed", message: signInProblem(error, "The token couldn't be renewed. Try again.") });
    }
  };

  return { state, isBusy: state.status === "connecting" || state.status === "renewing", connect, renew };
}

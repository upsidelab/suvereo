/** Where the sign-in window tells the form that it is back. */
export const OAUTH_CHANNEL = "suvereo-oauth";

const OUTCOMES = ["connected", "failed", "expired"] as const;
export type OAuthOutcome = (typeof OUTCOMES)[number];

/** The form asks the server how the sign-in of this state went. */
export interface OAuthMessage {
  state: string;
}

/** Null when the server is older than the outcome. */
export const readOutcome = (text: string | null): OAuthOutcome | null =>
  OUTCOMES.find((outcome) => outcome === text) ?? null;

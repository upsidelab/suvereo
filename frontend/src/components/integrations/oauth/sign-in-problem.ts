import { errorDetail } from "@/lib/api-error.ts";

/** A sign-in that didn't work out, in words for the person. */
export class SignInProblem extends Error {}

/** Why nothing came out of a sign-in. Some systems give only a code, such as "server_error". */
export function refusal(reason: string): SignInProblem {
  if (reason === "access_denied") return new SignInProblem("The access wasn't approved, so nothing was connected. Press Connect to try again.");
  const isCode = /^\w+$/.test(reason);
  return new SignInProblem(isCode ? `Nothing was connected. The other system answered "${reason}".` : `Nothing was connected. ${reason}`);
}

export function signInProblem(error: unknown, fallback: string): string {
  return error instanceof SignInProblem ? error.message : errorDetail(error, fallback);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public response: {
      data: unknown;
      status: number;
    }
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.response.status === 404;

/** Gone, or not for this person. The server doesn't always tell which. */
export const isDenied = (error: unknown) => error instanceof ApiError && [403, 404].includes(error.response.status);

export function errorDetail(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const data = error.response.data;
    if (typeof data === "object" && data !== null && "detail" in data && typeof data.detail === "string") {
      return data.detail;
    }
  }
  return fallback;
}

/** What the server says about a field: without the words pydantic puts before a plugin's own check, and with ours. */
export function problemText(value: unknown): string {
  if (Array.isArray(value)) return value.map(problemText).join(" ");
  return String(value).replace(/^(Value error|Assertion failed), /, "").replace(/\bdata ?set\b/g, "workspace");
}

/** Why a save failed, unless the server refused what was sent. `failure` is "The settings couldn't be saved." */
export function saveFailure(error: unknown, failure: string): string | null {
  if (!(error instanceof ApiError)) return `${failure} Check your connection and try again.`;
  const { status, data } = error.response;
  if (status === 403) return `${failure} You don't have permission for it anymore.`;
  if (status === 404) return `${failure} It is no longer here, or you lost access to it.`;
  return status === 400 && typeof data === "object" && data !== null && !Array.isArray(data) ? null : `${failure} Try again.`;
}

export async function ensureOk(response: Response): Promise<void> {
  if (response.ok) return;
  const data = await response.json().catch(() => ({}));
  throw new ApiError(`Request failed (${response.status}) ${response.url}`, { data, status: response.status });
}

// DRF's PageNumberPagination text; the server has no LocaleMiddleware, so it stays in English.
export function isPastLastPage(error: unknown): boolean {
  return error instanceof ApiError && error.response.status === 404 && errorDetail(error, "") === "Invalid page.";
}

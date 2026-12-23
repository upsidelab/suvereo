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

export function errorDetail(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const data = error.response.data;
    if (typeof data === "object" && data !== null && "detail" in data && typeof data.detail === "string") {
      return data.detail;
    }
  }
  return fallback;
}

/** What the server says about a field, without the words pydantic puts before a plugin's own check. */
export function problemText(value: unknown): string {
  if (Array.isArray(value)) return value.map(problemText).join(" ");
  return String(value).replace(/^(Value error|Assertion failed), /, "");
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

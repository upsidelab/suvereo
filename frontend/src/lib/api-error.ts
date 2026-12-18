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

export function errorDetail(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const data = error.response.data;
    if (typeof data === "object" && data !== null && "detail" in data && typeof data.detail === "string") {
      return data.detail;
    }
  }
  return fallback;
}

export async function ensureOk(response: Response): Promise<void> {
  if (response.ok) return;
  const data = await response.json().catch(() => ({}));
  throw new ApiError(`Request failed (${response.status}) ${response.url}`, { data, status: response.status });
}

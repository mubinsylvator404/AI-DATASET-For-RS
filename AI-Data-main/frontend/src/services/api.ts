export const API_BASE = `${import.meta.env.VITE_API_URL ?? ""}/api`;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
  /** Worth trying again later: no connection, a busy server or a server fault. */
  get temporary() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_BASE + path, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      credentials: "include",
      keepalive: options.keepalive,
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal ?? (options.keepalive ? undefined : AbortSignal.timeout(20_000)),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, "OFFLINE", "We could not reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const e = data?.error;
    throw new ApiError(response.ok ? 502 : response.status, e?.code ?? "UNKNOWN", e?.message ?? "Something went wrong. Please try again.", e?.details);
  }
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

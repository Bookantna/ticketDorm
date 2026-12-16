/**
 * Tiny fetch wrapper for the TicketDorm API.
 * - The session lives in an HttpOnly cookie, so we never touch tokens here.
 * - Writes carry the XSRF token (double-submit cookie). If it has expired we refresh it and retry once.
 * - Errors are RFC 9457 problem documents and surface as ApiError with a stable `code`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  body?: unknown;
  signal?: AbortSignal;
}

function readCookie(name: string): string | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function refreshCsrf(): Promise<void> {
  await fetch("/api/csrf", { credentials: "same-origin", headers: { Accept: "application/json" } });
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const method = opts.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    if (!readCookie("XSRF-TOKEN")) await refreshCsrf();
    headers["X-XSRF-TOKEN"] = readCookie("XSRF-TOKEN") ?? "";
  }
  return fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: opts.signal,
  });
}

async function toError(res: Response): Promise<ApiError> {
  let body: { code?: string; detail?: string; errors?: Record<string, string> } = {};
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  const fallback =
    res.status >= 500 ? "Something went wrong on our side. Please try again." : "That didn't work. Please try again.";
  return new ApiError(res.status, body.code ?? "error", body.detail ?? fallback, body.errors ?? {});
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(path, opts);
    if (res.status === 403 && (opts.method ?? "GET") !== "GET") {
      const copy = res.clone();
      const problem = await copy.json().catch(() => ({}));
      if (problem?.code === "csrf") {
        await refreshCsrf();
        res = await send(path, opts);
      }
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "network", "We couldn't reach TicketDorm. Check your connection and try again.");
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function query(params: Record<string, string | number | boolean | string[] | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, v));
    else sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

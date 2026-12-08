/**
 * Thin fetch wrapper for the Laravel API. Same-origin requests with the
 * Sanctum session cookie; the XSRF token is sent back as a header.
 * Errors arrive as RFC 9457 problem details and become ApiError.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public errors: Record<string, string[]> = {},
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

function xsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

let csrfReady: Promise<void> | null = null;
export function ensureCsrf(force = false): Promise<void> {
  if (force || !csrfReady || !xsrfToken()) {
    csrfReady = fetch("/sanctum/csrf-cookie", { credentials: "include" }).then(() => undefined);
  }
  return csrfReady;
}

function currentLocale(): string {
  if (typeof document === "undefined") return "de";
  return document.documentElement.lang || "de";
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown; idempotencyKey?: string } = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET") await ensureCsrf();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Accept-Language", currentLocale());
  headers.set("X-Requested-With", "XMLHttpRequest");
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const token = xsrfToken();
  if (token) headers.set("X-XSRF-TOKEN", token);
  if (init.idempotencyKey) headers.set("Idempotency-Key", init.idempotencyKey);

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });

  if (res.status === 419 && method !== "GET") {
    await ensureCsrf(true); // session rotated: fetch a fresh token once and retry
    return api<T>(path, init);
  }
  if (res.status === 204) return undefined as T;
  const isJson = (res.headers.get("Content-Type") ?? "").includes("json");
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    const { code, detail, title, errors, ...extra } = body ?? {};
    delete extra.status;
    throw new ApiError(res.status, code ?? `http_${res.status}`, detail ?? title ?? res.statusText, errors ?? {}, extra);
  }
  return body as T;
}

export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export interface Paginated<T> {
  data: T[];
  meta?: { current_page: number; last_page: number; per_page: number; total: number };
  current_page?: number;
  last_page?: number;
  total?: number;
  per_page?: number;
}

export function pageMeta<T>(p?: Paginated<T>) {
  if (!p) return { page: 1, last: 1, total: 0 };
  return {
    page: p.meta?.current_page ?? p.current_page ?? 1,
    last: p.meta?.last_page ?? p.last_page ?? 1,
    total: p.meta?.total ?? p.total ?? p.data.length,
  };
}

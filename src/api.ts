import { API_URL, IS_STAGING } from "./config";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function apiUrl(path: string) {
  return API_URL.replace(/\/+$/, "") + path;
}

export async function apiFetch(url: string, options: RequestInit = {}) {
  const stagingWrite = IS_STAGING && !["GET", "HEAD"].includes((options.method || "GET").toUpperCase());
  const controller = options.signal ? undefined : new AbortController();
  const timeout = controller
    ? setTimeout(() => controller.abort(), 90000)
    : undefined;
  const signal = options.signal ?? controller?.signal;
  try {
  if (stagingWrite) {
    const response = await fetch(apiUrl("/api/ready"), { signal, redirect: "error", cache: "no-store" });
    if (!response.ok || response.headers.get("X-Portfolio-Environment") !== "staging") {
      throw new ApiError(503, "Staging writes require a ready staging API.");
    }
  }
  return await fetch(url, { ...options, signal, redirect: stagingWrite ? "error" : options.redirect });
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

export function apiResponse(path: string, options: RequestInit = {}) {
  return apiFetch(apiUrl(path), options);
}

export async function jsonResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.message || "The request could not be completed.");
  if (data === null) {
    if (response.headers.get("content-type")?.includes("application/json")) return data as T;
    throw new ApiError(response.status, "The server returned an unexpected response.");
  }
  return data as T;
}

export async function apiJson<T>(path: string, options?: RequestInit) {
  return jsonResponse<T>(await apiResponse(path, options));
}

export function jsonBody(method: string, data: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}

export function mediaUrl(id: number) {
  return apiUrl("/api/media/" + id + "/file");
}

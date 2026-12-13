import { apiFetch, apiResponse, apiUrl, jsonBody, jsonResponse } from "./api";
import { invalidateSite } from "./siteContent";

const storageKey = "portfolioAdminSession";
interface AdminSession { token: string; expiresAt: number; }
export function getAdminSession(): AdminSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as AdminSession | null;
    return session && /^[a-f0-9]{64}$/.test(session.token) && session.expiresAt > Date.now() ? session : null;
  } catch { return null; }
}
export function hasAdminSession() { return getAdminSession() !== null; }
export async function signInAdmin(email: string, password: string) {
  const response = await apiResponse("/api/admin/login", { ...jsonBody("POST", { email, password }), redirect: "error" });
  const data = await jsonResponse<AdminSession>(response);
  if (!data || !/^[a-f0-9]{64}$/.test(data.token) || !Number.isFinite(data.expiresAt)) throw new Error("Unable to sign in.");
  sessionStorage.setItem(storageKey, JSON.stringify({ token: data.token, expiresAt: data.expiresAt }));
}
async function authorized(url: string, options: RequestInit = {}) {
  if (new URL(url).origin !== new URL(apiUrl("/")).origin) throw new Error("Invalid API origin.");
  const session = getAdminSession();
  const headers = new Headers(options.headers);
  if (session) headers.set("Authorization", "Bearer " + session.token);
  return { session, response: await apiFetch(url, { ...options, headers, redirect: "error" }) };
}
export async function adminFetch(url: string, options: RequestInit = {}) {
  const { session, response } = await authorized(url, options);
  const current = getAdminSession();
  if (response.status === 401 && (!current || current.token === session?.token)) {
    sessionStorage.removeItem(storageKey);
    if (location.pathname !== "/admin/login" && (location.pathname === "/admin" || location.pathname.startsWith("/admin/"))) location.replace("/admin/login");
  }
  return response;
}
export async function adminJson<T = unknown>(path: string, options?: RequestInit) {
  const data = await jsonResponse<T>(await adminFetch(apiUrl(path), options));
  if (options?.method && options.method !== "GET") invalidateSite();
  return data;
}
export async function checkAdminSession() {
  if (!getAdminSession()) return false;
  const { session, response } = await authorized(apiUrl("/api/admin/session"), { signal: AbortSignal.timeout(8000) });
  const current = getAdminSession();
  if (response.status === 401 && (!current || current.token === session?.token)) sessionStorage.removeItem(storageKey);
  return response.ok;
}
export async function signOutAdmin() {
  const session = getAdminSession();
  sessionStorage.removeItem(storageKey);
  if (session) await apiResponse("/api/admin/session", {
    method: "DELETE", redirect: "error", headers: { Authorization: "Bearer " + session.token },
    signal: AbortSignal.timeout(3000),
  }).catch(() => {});
}

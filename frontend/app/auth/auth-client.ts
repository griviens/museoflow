'use client';

let accessToken: string | null = null;
let refreshAt = 0;
let inFlight: Promise<string | null> | null = null;
export type Profile = { id: string; email: string; displayName: string; role: 'VISITOR' | 'OPERATOR' | 'ADMIN' };
export type AuthResult = { accessToken: string; tokenType: 'Bearer'; expiresIn: number; user: Profile };
export function currentAccessToken() { return accessToken; }
function keep(result: AuthResult) { accessToken = result.accessToken; refreshAt = Date.now() + Math.max(0, result.expiresIn - 30) * 1000; return result; }
async function send<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`/api/v1${path}`, { ...init, credentials: 'include', headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers } });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.message === 'string' ? error.message : 'Richiesta non riuscita.');
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export async function apiRequest<T>(path: string, init: RequestInit = {}, authenticated = false): Promise<T> {
  if (authenticated && (!accessToken || Date.now() >= refreshAt)) await refresh();
  const request = () => send<T>(path, { ...init, headers: { ...init.headers, ...(authenticated && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) } });
  try { return await request(); }
  catch (error) {
    if (!authenticated || !(error instanceof Error) || !error.message.includes('Autenticazione')) throw error;
    if (!await refresh()) throw error;
    return request();
  }
}
export async function register(input: { email: string; displayName: string; password: string }) { return send<Profile>('/auth/register', { method: 'POST', body: JSON.stringify(input) }); }
export async function login(input: { email: string; password: string }) { const result = keep(await send<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify(input) })); return result.user; }
export async function refresh() {
  if (inFlight) return inFlight;
  inFlight = send<AuthResult>('/auth/refresh', { method: 'POST' }).then((result) => keep(result).accessToken).catch(() => { accessToken = null; return null; }).finally(() => { inFlight = null; });
  return inFlight;
}
export async function profile() {
  if (!accessToken || Date.now() >= refreshAt) await refresh();
  if (!accessToken) return null;
  try { return await send<Profile>('/auth/me', { headers: { Authorization: `Bearer ${accessToken}` } }); }
  catch (error) {
    if (!(error instanceof Error) || !error.message.includes('Autenticazione')) throw error;
    await refresh();
    if (!accessToken) return null;
    return send<Profile>('/auth/me', { headers: { Authorization: `Bearer ${accessToken}` } });
  }
}
export async function logout() {
  try { await send<void>('/auth/logout', { method: 'POST' }); }
  finally { accessToken = null; refreshAt = 0; }
}

export function scheduleRenewal(onSession: (user: Profile | null) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const schedule = () => {
    if (stopped || !accessToken) return;
    timer = setTimeout(async () => {
      const token = await refresh();
      if (!token) { onSession(null); return; }
      try { onSession(await profile()); schedule(); }
      catch { accessToken = null; onSession(null); }
    }, Math.max(1000, refreshAt - Date.now()));
  };
  schedule();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}

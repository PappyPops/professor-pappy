/**
 * Small auth helpers: salted SHA-256 for the family code and dashboard PIN,
 * random session tokens kept in D1, and HttpOnly cookies.
 */

const enc = new TextEncoder();

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export function randomToken(bytes = 32): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Family code is case- and space-insensitive ("Faith " == "faith"). */
export const normalizeCode = (s: string) => s.trim().toLowerCase();

export async function hashSecret(secret: string, salt = randomToken(8)): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`${salt}:${secret}`));
  return `${salt}:${hex(digest)}`;
}

export async function verifySecret(secret: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [salt, want] = stored.split(":");
  const got = (await hashSecret(secret, salt)).split(":")[1];
  // constant-time-ish compare
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

export function getCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function setCookie(name: string, value: string, maxAgeSeconds: number): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export const clearCookie = (name: string) => `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

export const TABLET_COOKIE = "pp_tab";
export const PAPPY_COOKIE = "pp_pappy";
export const FIVE_YEARS = 60 * 60 * 24 * 365 * 5;
export const THIRTY_DAYS = 60 * 60 * 24 * 30;

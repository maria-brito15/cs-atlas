import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** HTTP Basic check against the admin token; the user name is ignored. */
export function basicAuthOk(header: string | null, token: string): boolean {
  const m = /^Basic ([A-Za-z0-9+/=]+)$/.exec(header ?? "");
  if (!m) return false;
  const decoded = Buffer.from(m[1], "base64").toString();
  return timingSafeEqual(digest(decoded.slice(decoded.indexOf(":") + 1)), digest(token));
}

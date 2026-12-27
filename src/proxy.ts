import { NextResponse, type NextRequest } from "next/server";
import { basicAuthOk } from "./lib/auth.ts";
import { clientKey, createLimiter } from "./lib/rate-limit.ts";

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

// requests per client per minute; per process, so several instances need a shared limit at the reverse proxy
const limit = createLimiter(Number(process.env.RATE_LIMIT) || 600, 60_000);

export function proxy(req: NextRequest) {
  const wait = limit(clientKey(req.headers.get("x-forwarded-for")));
  if (wait) return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": String(wait) } });
  if (!/^\/admin(\/|$)/.test(req.nextUrl.pathname)) return NextResponse.next();
  const token = process.env.ADMIN_TOKEN;
  if (!token || token.length < 12) return new NextResponse("Not found", { status: 404 });
  if (basicAuthOk(req.headers.get("authorization"), token)) return NextResponse.next();
  return new NextResponse("Authentication required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="CS Atlas admin"' } });
}

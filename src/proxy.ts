import { NextResponse, type NextRequest } from "next/server";
import { basicAuthOk } from "./lib/auth.ts";

export const config = { matcher: ["/admin/:path*"] };

export function proxy(req: NextRequest) {
  const token = process.env.ADMIN_TOKEN;
  if (!token || token.length < 12) return new NextResponse("Not found", { status: 404 });
  if (basicAuthOk(req.headers.get("authorization"), token)) return NextResponse.next();
  return new NextResponse("Authentication required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="CS Atlas admin"' } });
}

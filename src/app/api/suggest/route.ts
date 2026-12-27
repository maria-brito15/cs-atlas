import { suggest } from "../../../lib/queries.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return Response.json(await suggest(p.get("type") === "player" ? "player" : "team", (p.get("q") ?? "").replaceAll("\0", "").slice(0, 80)));
}

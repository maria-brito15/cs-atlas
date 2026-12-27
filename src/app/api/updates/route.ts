import { updates } from "../../../lib/queries.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const slugs = (k: string) => q.getAll(k).filter((s) => /^[a-z0-9-]{1,90}$/.test(s)).slice(0, 50);
  return Response.json(await updates(slugs("team"), slugs("player")));
}

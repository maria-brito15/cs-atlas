import { profile } from "../../../lib/timeline.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const wanted = (["team", "player"] as const).flatMap((kind) => q.getAll(kind).filter((s) => /^[a-z0-9-]{1,90}$/.test(s)).map((slug) => [kind, slug] as const)).slice(0, 20);
  const found = [];
  for (const [kind, slug] of wanted) found.push(await profile(kind, slug));
  return Response.json(found.filter(Boolean));
}

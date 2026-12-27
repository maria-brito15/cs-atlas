import { sql } from "../lib/db.ts";
import { httpsUrl } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { catalog } from "./catalog.ts";
import type { Provider } from "./provider.ts";

interface Item { gid: string; title: string; url: string; date: number }

export const steamNews: Provider = {
  ...catalog.steamNews,
  async sync() {
    const r = await getJson<{ appnews: { newsitems: Item[] } }>(
      "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730&count=200&maxlength=1&feeds=steam_community_announcements");
    let items = 0;
    // headline, date and link only: article bodies are not republished
    for (const n of r.appnews.newsitems) {
      const url = httpsUrl(n.url);
      if (!url) continue;
      await sql`INSERT INTO news VALUES ('steam', ${n.gid}, ${n.title.slice(0, 300)}, ${url}, ${new Date(n.date * 1000)})
        ON CONFLICT (source, external_id) DO UPDATE SET title = EXCLUDED.title, url = EXCLUDED.url`;
      items++;
    }
    return { items };
  },
};

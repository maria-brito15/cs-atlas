// Static provider facts, safe to import from the web app.
export const catalog = {
  vrs: {
  id: "vrs", name: "Valve Regional Standings", capabilities: ["rankings", "matches", "rosters", "prizes"], requiredEnv: [],
  attribution: "Valve Regional Standings (event data for the standings provided by HLTV.org)", terms: "https://github.com/ValveSoftware/counter-strike_regional_standings",
  },
  wikidata: {
  id: "wikidata", name: "Wikidata", capabilities: ["players", "teams", "events", "team history"], requiredEnv: [],
  attribution: "Wikidata (CC0)", terms: "https://www.wikidata.org/wiki/Wikidata:Licensing",
  },
  steamNews: {
  id: "steam", name: "Steam News (official Counter-Strike)", capabilities: ["news"], requiredEnv: [],
  attribution: "Counter-Strike announcements via the Steam Web API. Not affiliated with or endorsed by Valve.", terms: "https://steamcommunity.com/dev/apiterms",
  },
  wikipedia: {
  id: "wikipedia", name: "Wikipedia introductions", capabilities: ["biographies", "profile links"], requiredEnv: [],
  attribution: "Wikipedia, CC BY-SA 4.0 (links from Wikidata, CC0)", terms: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  majors: {
  id: "majors", name: "Wikipedia Major results (unofficial)", capabilities: ["map scores", "round scores"], requiredEnv: [],
  attribution: "Wikipedia, CC BY-SA 4.0. Unofficial and possibly wrong.", terms: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  history: {
  id: "history", name: "Wikipedia history", capabilities: ["champions", "map pool"], requiredEnv: [],
  attribution: "Wikipedia, CC BY-SA 4.0. Unofficial.", terms: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  pandascore: {
  id: "pandascore", name: "PandaScore", capabilities: ["upcoming matches", "running matches", "series scores", "streams"],
  requiredEnv: ["PANDASCORE_TOKEN"], attribution: "Source: PandaScore", terms: "https://www.pandascore.co/terms-and-condition",
  },
};
export const missingEnv = (p: { requiredEnv: string[] }) => p.requiredEnv.filter((k) => !process.env[k]);

/** Plain-language reading of a match for someone new to the game. Says only what the data supports. */

export interface Importance { level: 0 | 1 | 2 | 3 | 4 | 5; label: string; why: string }

export function importance(league: string, serie: string | null, stage: string, tier: string | null): Importance {
  const text = `${league} ${serie ?? ""} ${stage}`;
  const major = /\bmajor\b/i.test(text), qualifier = /qualif|rmr/i.test(text);
  if (major && qualifier && (tier === "s" || tier === "a")) return { level: 4, label: "Road to a Major", why: "Teams are playing for a place at a Major, the most important tournament in the game." };
  if (major && !qualifier && tier === "s") return { level: 5, label: "MAJOR", why: "The biggest event in Counter-Strike, sponsored by Valve. Winning one is like winning a world championship." };
  if (tier === "s") return { level: 4, label: "Elite event", why: "Top teams in the world. A title here matters a lot." };
  if (tier === "a") return { level: 3, label: "Big event", why: "Strong professional teams and good prize money." };
  if (tier === "b") return { level: 2, label: "Mid-level event", why: "Established teams trying to reach the big stages." };
  if (tier === "c" || tier === "d") return { level: 1, label: "Small event", why: "Rising or regional teams. Mostly matters to the teams involved." };
  return { level: 0, label: "Unrated event", why: "The source gives no tier for this event." };
}

export const length = (bestOf: number | null) =>
  !bestOf ? null : bestOf === 1 ? "Best of 1: a single map decides it" : `Best of ${bestOf}: first to win ${Math.floor(bestOf / 2) + 1} maps`;

/** "Lower Bracket Final: A vs B" -> "Lower Bracket Final" */
export const roundName = (label: string) => label.split(":")[0].trim();

export interface Next { label: string; at: Date | null }
export interface Outcome { text: string; next: Next | null; certain: boolean }
export interface Context { league: string; stage: string; label: string | null; hasBracket: boolean | null; winner: Next | null; loser: Next | null; bracketKnown: boolean }

export function outcomes(c: Context): { win: Outcome; lose: Outcome } | null {
  if (!c.hasBracket) return null; // table stages: no single match decides
  const to = (n: Next, verb: string): Outcome => ({ text: `${verb} the ${roundName(n.label)}`, next: n, certain: true });
  const say = (text: string, certain = false): Outcome => ({ text, next: null, certain });
  if (!c.bracketKnown) return null;
  const grand = /grand final/i.test(c.label ?? "");
  const group = /group/i.test(c.stage);
  const win = c.winner ? to(c.winner, "Goes to")
    : grand ? say(`Wins ${c.league}`, true)
    : group ? say("Should advance from the group (the bracket lists no further group match)")
    : say("The published bracket lists no next match");
  const lose = c.loser ? to(c.loser, "Drops to")
    : grand ? say("Finishes second", true)
    : say("No further match in this bracket, which normally means elimination");
  return { win, lose };
}

export type Phase = "played" | "live" | "due" | "next";
/** "due": the start time has passed but the source has not said it is running or over. */
export const phase = (status: string, startsAt: Date | null, now = new Date()): Phase =>
  status === "finished" ? "played" : status === "running" ? "live" : startsAt && startsAt <= now ? "due" : "next";

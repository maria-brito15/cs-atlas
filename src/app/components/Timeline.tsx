import { parts, relative } from "../../lib/dates.ts";

export interface Item { date: string; type: "next" | "win" | "loss" | "move" | "rank" | "award"; who: string; text: string; href: string }
const TAG = { next: "Coming", win: "Win", loss: "Loss", move: "Roster", rank: "Ranking", award: "Award" };

/** Newest (and future) first. Awards are dated by year only. */
export function Timeline({ items, showWho, limit = 40 }: { items: Item[]; showWho?: boolean; limit?: number }) {
  if (!items.length) return <p className="empty">Nothing recorded yet.</p>;
  return (
    <ol className="timeline">
      {items.slice(0, limit).map((i, n) => (
        <li key={`${i.date}-${i.text}-${n}`} className={i.type}>
          <time dateTime={i.date}>{i.type === "award" ? i.date.slice(0, 4) : <>{parts(i.date).full} <small>{relative(i.date)}</small></>}</time>
          <p><b>{TAG[i.type]}</b> {showWho && <em>{i.who}</em>} <a href={i.href}>{i.text}</a></p>
        </li>
      ))}
    </ol>
  );
}

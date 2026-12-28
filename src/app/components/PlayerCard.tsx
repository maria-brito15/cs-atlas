import Link from "next/link";
import { flag } from "../../lib/identity.ts";
import { Badge, pct, thumb } from "./ui.tsx";

export interface CardPlayer { slug: string; nickname: string; real_name?: string | null; country: string | null; photo_url: string | null; played: number; won: number; team?: string | null; uncertain?: boolean }

/** `figure` replaces the win-rate line where another fact fits better. */
export function PlayerCard({ p, note, children, figure }: { p: CardPlayer; note: string; children?: React.ReactNode; figure?: React.ReactNode }) {
  return (
    <Link className="person" href={`/players/${p.slug}`}>
      <div className="portrait">
        <span aria-hidden="true">{p.nickname.slice(0, 2).toUpperCase()}</span>
        {p.photo_url && <img src={thumb(p.photo_url)} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      </div>
      <div>
        <b>{p.nickname}{p.uncertain && <abbr title="This nickname may belong to more than one person"> ?</abbr>}</b>
        {p.real_name && <span>{p.real_name}</span>}
        {p.country && <span>{flag(p.country)} {p.country}</span>}
        {p.team && <span className="team"><Badge name={p.team} /><span>{p.team}</span></span>}
        {children}
        <span className="figure">{figure !== undefined ? figure : <><span><strong>{pct(p.won, p.played)}</strong> win rate</span><span>{p.won} of {p.played}, {note}</span></>}</span>
      </div>
    </Link>
  );
}

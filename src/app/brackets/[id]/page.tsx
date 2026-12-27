import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { side } from "../../../lib/bracket.ts";
import { roundName } from "../../../lib/stakes.ts";
import { today } from "../../../lib/dates.ts";
import { Day, PageHead, Panel, Source } from "../../components/ui.tsx";

const TITLES = { upper: "Upper bracket / main", lower: "Lower bracket (second chance)", final: "Grand final" };

export default async function Bracket({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const [stage] = await sql`SELECT league, serie, name FROM stage WHERE ps_id = ${id}`;
  const nodes = await sql`SELECT * FROM bracket_match WHERE stage_id = ${id} ORDER BY depth, starts_at, ps_id`;
  if (!stage || !nodes.length) notFound();
  const team = (n: (typeof nodes)[number], s: "a" | "b") => (
    <p className={n.winner_side === s ? "won" : n.winner_side ? "lost" : undefined}><span>{n[`${s}_name`] ?? "TBD"}</span><b>{n[`${s}_score`] ?? ""}</b></p>
  );
  return (
    <>
      <PageHead title={`${stage.league} ${stage.serie ?? ""}`} lead={<span>{stage.name}</span>} />
      {(["upper", "lower", "final"] as const).map((k) => {
        const list = nodes.filter((n) => side(n.label) === k);
        return list.length > 0 && (
          <Panel key={k} title={TITLES[k]}>
            <div className="bracket">
              {[...Map.groupBy(list, (n) => n.depth as number)].map(([d, round]) => (
                <div key={d} className="round">
                  <h3>Round {d + 1}</h3>
                  {round.map((n) => (
                    <div key={n.ps_id} className="node">
                      <small>{roundName(n.label)}{n.starts_at && <> · <Day d={today(n.starts_at)} inline /></>}{n.status === "canceled" && " · canceled"}</small>
                      {team(n, "a")}{team(n, "b")}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
      <Source>Source: PandaScore. Numbers are maps won.</Source>
    </>
  );
}

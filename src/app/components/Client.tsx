"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Picker } from "./Picker.tsx";
import { Timeline } from "./Timeline.tsx";
import type { Profile } from "../../lib/timeline.ts";
import { alertTitle, arrange, newAlerts, type Update } from "../../lib/prefs.ts";

type Kind = "team" | "player" | "event";
type Followed = { kind: Kind; slug: string; name: string };
const FOLLOW = "csatlas.follow";

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); window.addEventListener("storage", l); return () => { listeners.delete(l); window.removeEventListener("storage", l); }; };
/** A browser-stored JSON list that re-renders every component reading it. Unreadable storage reads as empty. */
export function useStored<T>(key: string, valid: (x: any) => boolean): [T[], (v: T[]) => void] {
  const raw = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(key) ?? "[]"; } catch { return "[]"; } }, () => "[]");
  let list: T[] = [];
  try { const v = JSON.parse(raw); if (Array.isArray(v)) list = v.filter(valid); } catch {}
  return [list, (v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} listeners.forEach((l) => l()); }];
}
const useFollowed = () => useStored<Followed>(FOLLOW, (x) => typeof x?.slug === "string" && typeof x?.name === "string");
// entries saved before players and events could be followed have no kind
const kindOf = (f: Followed): Kind => f.kind ?? "team";

export function FollowButton({ kind, slug, name }: Followed) {
  const [list, save] = useFollowed();
  const same = (f: Followed) => f.slug === slug && kindOf(f) === kind;
  const on = list.some(same);
  return <button type="button" className="follow" aria-pressed={on} onClick={() => save(on ? list.filter((f) => !same(f)) : [...list, { kind, slug, name }])}>{on ? "★ Following" : "☆ Follow"}</button>;
}

export function Following() {
  const [list] = useFollowed();
  if (!list.length) return <><p className="empty">Press Follow on any team, player or tournament and it appears here, with its next match. Your list is stored in this browser only.</p><p className="actions"><Link className="button" href="/teams">Browse teams</Link><Link className="button" href="/players">Browse players</Link></p></>;
  return <ul className="chips">{list.map((f) => <li key={`${kindOf(f)}-${f.slug}`}><Link href={`/${kindOf(f)}s/${encodeURIComponent(f.slug)}`}>{f.name}</Link></li>)}</ul>;
}

export function Alerts() {
  const [list] = useFollowed();
  const [state, setState] = useState<string>("unknown");
  useEffect(() => setState(typeof Notification === "undefined" ? "unsupported" : Notification.permission === "granted" && localStorage.getItem("csatlas.alerts") === "on" ? "on" : Notification.permission === "denied" ? "denied" : "off"), []);
  const query = new URLSearchParams();
  for (const f of list) if (kindOf(f) !== "event") query.append(kindOf(f), f.slug);
  const qs = query.toString();
  useEffect(() => {
    if (state !== "on" || !qs) return;
    const check = async () => {
      try {
        const res = await fetch(`/api/updates?${qs}`);
        if (!res.ok) return;
        const rows: Update[] = await res.json();
        const seen: string[] | null = JSON.parse(localStorage.getItem("csatlas.seen") ?? "null");
        const { fresh, next } = newAlerts(rows, seen);
        for (const r of fresh.slice(0, 5)) new Notification(alertTitle(r), { body: r.played_on, tag: `match-${r.id}` });
        localStorage.setItem("csatlas.seen", JSON.stringify(next));
      } catch {}
    };
    check();
    const t = setInterval(check, 300_000);
    return () => clearInterval(t);
  }, [state, qs]);
  if (state === "unknown") return null;
  if (state === "unsupported") return <p className="source">This browser has no notification support.</p>;
  if (state === "denied") return <p className="source">Notifications are blocked in your browser settings.</p>;
  const toggle = async () => {
    if (state === "on") { localStorage.setItem("csatlas.alerts", "off"); setState("off"); return; }
    if ((await Notification.requestPermission()) !== "granted") return setState("denied");
    localStorage.setItem("csatlas.alerts", "on");
    localStorage.removeItem("csatlas.seen"); // start from what exists now instead of announcing old results
    setState("on");
  };
  return <p><button type="button" aria-pressed={state === "on"} onClick={toggle}>{state === "on" ? "Alerts on" : "Turn on match alerts"}</button> <span className="source">Works while this page is open.</span></p>;
}

export function SavedFilters() {
  const [list, save] = useStored<{ name: string; query: string }>("csatlas.filters", (x) => typeof x?.name === "string" && typeof x?.query === "string" && x.query.startsWith("?"));
  const [name, setName] = useState("");
  return (
    <div>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || !location.search) return; save([...list.filter((f) => f.name !== name.trim()), { name: name.trim(), query: location.search }]); setName(""); }}>
        <label>Save current filter as<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>
        <button>Save</button>
      </form>
      {list.length > 0 && <ul className="chips">{list.map((f) => <li key={f.name}><a href={`/matches${f.query}`}>{f.name}</a> <button type="button" aria-label={`Remove saved filter ${f.name}`} onClick={() => save(list.filter((x) => x !== f))}>×</button></li>)}</ul>}
    </div>
  );
}

/** Home panels can be hidden and reordered; the choice stays in this browser. */
export function Dashboard({ panels }: { panels: { id: string; title: string; node: ReactNode; off?: boolean; wide?: boolean }[] }) {
  const [prefs, save] = useStored<{ id: string; hidden?: boolean; wide?: boolean }>("csatlas.home", (x) => typeof x?.id === "string");
  const [editing, setEditing] = useState(false);
  const by = new Map(panels.map((p) => [p.id, p]));
  const order = arrange(panels.map((p) => p.id), prefs, panels.filter((p) => p.off).map((p) => p.id))
    .map((o: { id: string; hidden?: boolean; wide?: boolean }) => ({ ...o, wide: o.wide ?? !!by.get(o.id)!.wide }));
  const shown = order.filter((o) => !o.hidden);
  const rest = order.filter((o) => o.hidden);
  const set = (id: string, change: { hidden?: boolean; wide?: boolean }) => save(order.map((x) => (x.id === id ? { ...x, ...change } : x)));
  // moves among the visible panels, so one press always changes what is on screen
  const move = (id: string, step: number) => {
    const other = shown[shown.findIndex((x) => x.id === id) + step];
    const next = [...order];
    const [i, j] = [next.findIndex((x) => x.id === id), next.findIndex((x) => x.id === other.id)];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  return (
    <>
      <div className="customize"><h2>Your dashboard</h2><button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "✓ Done" : "✎ Customize home"}</button>
        {editing && <button type="button" onClick={() => save([])}>Reset to default</button>}</div>
      {editing && (
        <section className="panel">
          <h2><span>Add to your home</span></h2>
          {rest.length ? <ul className="chips">{rest.map((o) => <li key={o.id}><button type="button" onClick={() => save([...order.filter((x) => x.id !== o.id), { ...o, hidden: false }])}>+ {by.get(o.id)!.title}</button></li>)}</ul> : <p className="empty">Everything is already on your home.</p>}
        </section>
      )}
      <div className="grid home">
        {shown.map((o, i) => {
          const panel = by.get(o.id)!;
          return (
            <div key={o.id} className={o.wide ? "wide" : undefined}>
              {editing && (
                <div className="tools" role="group" aria-label={panel.title}>
                  <b>{panel.title}</b>
                  <button type="button" disabled={i === 0} onClick={() => move(o.id, -1)} aria-label={`Move ${panel.title} earlier`}>←</button>
                  <button type="button" disabled={i === shown.length - 1} onClick={() => move(o.id, 1)} aria-label={`Move ${panel.title} later`}>→</button>
                  <button type="button" aria-pressed={o.wide} onClick={() => set(o.id, { wide: !o.wide })}>Full width</button>
                  <button type="button" onClick={() => set(o.id, { hidden: true })} aria-label={`Remove ${panel.title}`}>✕ Remove</button>
                </div>
              )}
              {panel.node}
            </div>
          );
        })}
      </div>
      {!shown.length && <p className="empty">Your home is empty. Press Customize home to add panels.</p>}
    </>
  );
}

/** Next match of each followed team or player. */
export function MyNext() {
  const [list] = useFollowed();
  const [found, setFound] = useState<Profile[] | null>(null);
  const query = new URLSearchParams();
  for (const f of list) if (kindOf(f) !== "event") query.append(kindOf(f), f.slug);
  const qs = query.toString();
  useEffect(() => {
    if (!qs) return setFound([]);
    fetch(`/api/feed?${qs}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setFound).catch(() => {});
  }, [qs]);
  if (!qs) return null;
  if (!found) return <p className="empty">Loading…</p>;
  return <ul className="list">{found.map((p) => { const next = [...p.items].reverse().find((i) => i.type === "next"); return <li key={p.slug}><div><Link href={`/${p.kind}s/${p.slug}`}>{p.name}</Link><small>{next ? <><Link href={next.href}>{next.text}</Link> · {next.date}</> : "No match announced"}</small></div></li>; })}</ul>;
}

const THEMES = [["auto", "Auto"], ["dark", "Dark"], ["light", "Light"], ["ct", "Counter-Terrorist"], ["t", "Terrorist"], ["neon", "Neon"], ["sakura", "Sakura"], ["contrast", "High contrast"]];

export function ThemePicker() {
  const [theme, setTheme] = useState("auto");
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? "auto"), []);
  const choose = (next: string) => {
    setTheme(next);
    if (next === "auto") {
      localStorage.removeItem("csatlas.theme");
      delete document.documentElement.dataset.theme;
    } else {
      localStorage.setItem("csatlas.theme", next);
      document.documentElement.dataset.theme = next;
    }
  };
  return (
    <span className="themes">
      <select aria-label="Theme" value={theme} onChange={(e) => choose(e.target.value)}>{THEMES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
    </span>
  );
}

export function LocalTime({ iso, timeOnly }: { iso: string; timeOnly?: boolean }) {
  const [text, setText] = useState(`${iso.slice(timeOnly ? 11 : 0, 16).replace("T", " ")} UTC`);
  useEffect(() => setText(new Date(iso).toLocaleString(undefined, timeOnly ? { timeStyle: "short" } : { dateStyle: "medium", timeStyle: "short" })), [iso, timeOnly]);
  return <time dateTime={iso}>{text}</time>;
}

export function AutoRefresh({ seconds }: { seconds: number }) {
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) location.reload(); }, seconds * 1000); return () => clearInterval(t); }, [seconds]);
  return null;
}

export function MyFeed() {
  const [list, save] = useFollowed();
  const [found, setFound] = useState<Profile[] | null>(null);
  const query = new URLSearchParams();
  for (const f of list) if (kindOf(f) !== "event") query.append(kindOf(f), f.slug);
  const qs = query.toString();
  useEffect(() => {
    if (!qs) return setFound([]);
    const stop = new AbortController();
    fetch(`/api/feed?${qs}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject())).then(setFound).catch(() => {});
    return () => stop.abort();
  }, [qs]);
  const add = (kind: Kind) => (h: { slug: string; name: string }) => {
    if (!list.some((f) => f.slug === h.slug && kindOf(f) === kind)) save([...list, { kind, slug: h.slug, name: h.name }]);
  };
  const items = (found ?? []).flatMap((p) => p.items).sort((a, b) => b.date.localeCompare(a.date));
  // a match between two followed entries appears once
  const unique = items.filter((x, i) => items.findIndex((y) => y.href === x.href && y.date === x.date && y.type !== "move") === i || x.type === "move");
  const teams = (found ?? []).filter((p) => p.kind === "team").map((p) => p.slug);
  return (
    <>
      <div className="filters">
        <Picker name="team" label="Follow a team" type="team" onPick={add("team")} />
        <Picker name="player" label="Follow a player" type="player" onPick={add("player")} />
      </div>
      {!qs ? <p className="empty">You are not following anyone yet. Search above, or press Follow on a team or player page.</p>
        : found === null ? <p className="empty">Loading…</p> : (
        <>
          <div className="cards">
            {found.map((p) => {
              const next = [...p.items].reverse().find((i) => i.type === "next");
              const last = p.items.filter((i) => i.type === "win" || i.type === "loss").slice(0, 5);
              return (
                <article key={`${p.kind}-${p.slug}`} className="card">
                  <div className="cardtop"><span className="imp">{p.kind}</span><button type="button" onClick={() => save(list.filter((f) => !(f.slug === p.slug && kindOf(f) === p.kind)))}>Unfollow</button></div>
                  <h3><Link href={`/${p.kind}s/${p.slug}`}>{p.name}</Link></h3>
                  <p className="explain">{[p.team && `Last played for ${p.team}`, p.rank && `${p.kind === "player" ? "Team " : ""}#${p.rank} in the world`, p.played ? `won ${p.won} of ${p.played} recorded matches` : "no recorded match"].filter(Boolean).join(" · ")}</p>
                  <p>{next ? <><b>Next:</b> <Link href={next.href}>{next.text}</Link></> : <span className="dim">No match announced in the next 30 days.</span>}</p>
                  {last.length > 0 && <div className="form">{[...last].reverse().map((i) => <Link key={i.href} href={i.href} className={i.type === "win" ? "w" : "l"} title={i.text} aria-label={i.text}>{i.type === "win" ? "W" : "L"}</Link>)}</div>}
                </article>
              );
            })}
          </div>
          <section className="panel"><h2><span>Timeline</span></h2><Timeline items={unique} showWho limit={60} /></section>
          {teams.length > 0 && <p className="source">To get these by email too, put this line in the .env file: <code>ALERT_TEAMS={teams.join(",")}</code></p>}
        </>
      )}
    </>
  );
}

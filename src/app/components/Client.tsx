"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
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
  return <button type="button" aria-pressed={on} onClick={() => save(on ? list.filter((f) => !same(f)) : [...list, { kind, slug, name }])}>{on ? "★ Following" : "☆ Follow"}</button>;
}

export function Following() {
  const [list] = useFollowed();
  if (!list.length) return <p className="empty">Follow a team, player or event from its page and it appears here (stored in this browser only).</p>;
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
export function Dashboard({ panels }: { panels: { id: string; title: string; node: ReactNode }[] }) {
  const [prefs, save] = useStored<{ id: string; hidden?: boolean }>("csatlas.home", (x) => typeof x?.id === "string");
  const [editing, setEditing] = useState(false);
  const order = arrange(panels.map((p) => p.id), prefs);
  const swap = (i: number, j: number) => { const next = [...order]; [next[i], next[j]] = [next[j], next[i]]; save(next); };
  return (
    <>
      <p><button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Customize layout"}</button></p>
      {editing && (
        <ol className="panel">{order.map((o, i) => {
          const title = panels.find((p) => p.id === o.id)!.title;
          return (
            <li key={o.id}>
              <label><input type="checkbox" checked={!o.hidden} onChange={() => save(order.map((x) => (x.id === o.id ? { ...x, hidden: !x.hidden } : x)))} /> {title}</label>{" "}
              <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move ${title} up`}>↑</button>{" "}
              <button type="button" disabled={i === order.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Move ${title} down`}>↓</button>
            </li>
          );
        })}</ol>
      )}
      <div className="grid">{order.filter((o) => !o.hidden).map((o) => <div key={o.id}>{panels.find((p) => p.id === o.id)!.node}</div>)}</div>
    </>
  );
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

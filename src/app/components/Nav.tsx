"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Item = [string, string];
/** Direct destinations, by what a visitor came to do. */
const PRIMARY: Item[] = [["upcoming", "Matches"], ["events", "Tournaments"], ["teams", "Teams"], ["players", "Players"], ["rankings", "Rankings"], ["news", "News"], ["following", "★ Following"]];
const GROUPS: [string, Item[]][] = [
  ["Matches", [["upcoming", "Schedule"], ["matches", "Results"], ["calendar", "Calendar"], ["brackets", "Brackets"], ["events", "Tournaments"]]],
  ["Explore", [["teams", "Teams"], ["players", "Players"], ["organizations", "Organizations"], ["transfers", "Roster moves"], ["history", "History & champions"], ["news", "News"]]],
  ["Analyse", [["rankings", "World rankings"], ["compare", "Compare"], ["analysis", "Our analysis"]]],
  ["Learn", [["guide", "Beginner's guide"], ["cs2", "CS2 basics"], ["coverage", "Data coverage"], ["about", "About"], ["feedback", "Feedback"]]],
];
/** Sibling pages shown under the header while inside a section. */
const SECTIONS: Item[][] = [
  [["upcoming", "Schedule"], ["matches", "Results"], ["calendar", "Calendar"], ["brackets", "Brackets"]],
  [["events", "Tournaments"], ["history", "History & champions"]],
  [["teams", "Teams"], ["organizations", "Organizations"], ["transfers", "Roster moves"], ["compare?type=team", "Compare teams"]],
  [["players", "Players"], ["compare?type=player", "Compare players"]],
  [["rankings", "World rankings"], ["analysis", "Our analysis"], ["compare", "Compare"]],
  [["guide", "Beginner's guide"], ["cs2", "CS2 basics"], ["coverage", "Data coverage"], ["about", "About"], ["feedback", "Feedback"]],
];

const under = (path: string, p: string) => path === `/${p}` || path.startsWith(`/${p}/`);

function useMenus() {
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const close = () => ref.current?.querySelectorAll("details").forEach((d) => d.removeAttribute("open"));
  useEffect(() => close(), [path]);
  useEffect(() => {
    const out = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => {
      const open = ref.current?.querySelector("details[open] summary");
      if (e.key === "Escape" && open) { close(); (open as HTMLElement).focus(); }
    };
    document.addEventListener("click", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", out); document.removeEventListener("keydown", esc); };
  }, []);
  return { path, ref };
}

const Links = ({ items, path }: { items: Item[]; path: string }) => <ul>{items.map(([p, label]) => <li key={p}><Link href={`/${p}`} aria-current={under(path, p) ? "page" : undefined}>{label}</Link></li>)}</ul>;
const Groups = ({ groups, path }: { groups: typeof GROUPS; path: string }) => groups.map(([title, items]) => <div key={title}><p>{title}</p><Links items={items} path={path} /></div>);

export function Nav() {
  const { path, ref } = useMenus();
  // destinations that have no direct link of their own light up "More"
  const inMore = GROUPS.some(([, items]) => items.some(([p]) => under(path, p))) && !PRIMARY.some(([p]) => under(path, p));
  return (
    <div ref={ref} style={{ display: "contents" }}>
      <nav className="primary-nav" aria-label="Primary">
        {PRIMARY.map(([p, label]) => <Link key={p} href={`/${p}`} aria-current={under(path, p) ? "page" : undefined}>{label}</Link>)}
        <details>
          <summary className={inMore ? "on" : undefined}>More</summary>
          <div className="drop"><Groups groups={[GROUPS[0], ["Explore", GROUPS[1][1].slice(2)], GROUPS[2]]} path={path} /><Groups groups={[GROUPS[3]]} path={path} /></div>
        </details>
      </nav>
      <details className="menu">
        <summary>Menu</summary>
        <nav className="sheet" aria-label="All pages">
          <div><p>Start</p><Links items={[["following", "★ Following"]]} path={path} /><ul><li><Link href="/" aria-current={path === "/" ? "page" : undefined}>Home</Link></li></ul></div>
          <Groups groups={GROUPS} path={path} />
        </nav>
      </details>
    </div>
  );
}

export function SubNav() {
  const path = usePathname();
  const section = SECTIONS.find((items) => items.some(([p]) => !p.includes("?") && under(path, p)));
  // "compare" sits in several sections; on its own page the last, neutral one is used
  const items = under(path, "compare") ? SECTIONS[4] : section;
  if (!items) return null;
  return (
    <nav className="subnav" aria-label="Section">
      <ul>{items.map(([p, label]) => <li key={p}><Link href={`/${p}`} aria-current={under(path, p) ? "page" : undefined}>{label}</Link></li>)}</ul>
    </nav>
  );
}

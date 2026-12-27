"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const MENUS: [string, [string, string][]][] = [
  ["Matches", [["upcoming", "Schedule"], ["matches", "Results"], ["calendar", "Calendar"], ["events", "Tournaments"], ["brackets", "Brackets"]]],
  ["Teams & players", [["teams", "Teams"], ["players", "Players"], ["organizations", "Organizations"], ["transfers", "Transfers"]]],
  ["Analysis", [["analysis", "Our analysis"], ["rankings", "World rankings"], ["compare", "Compare"]]],
  ["Learn", [["guide", "Beginner's guide"], ["cs2", "CS2 basics"], ["history", "History & champions"], ["news", "News"], ["coverage", "Data coverage"], ["about", "About"], ["feedback", "Feedback"]]],
];

export function Nav() {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  const on = (p: string) => path === `/${p}` || path.startsWith(`/${p}/`);
  const close = (except?: Element | null) => ref.current?.querySelectorAll("details").forEach((d) => d !== except && d.removeAttribute("open"));
  useEffect(() => close(), [path]);
  useEffect(() => {
    const out = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("click", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", out); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <nav aria-label="Primary" ref={ref}>
      <Link href="/" aria-current={path === "/" ? "page" : undefined}>Home</Link>
      <Link href="/following" aria-current={on("following") ? "page" : undefined}>Following</Link>
      {MENUS.map(([title, items]) => (
        <details key={title} onToggle={(e) => { if (e.currentTarget.open) close(e.currentTarget); }}>
          <summary className={items.some(([p]) => on(p)) ? "on" : undefined}>{title}</summary>
          <ul>{items.map(([p, label]) => <li key={p}><Link href={`/${p}`} aria-current={on(p) ? "page" : undefined}>{label}</Link></li>)}</ul>
        </details>
      ))}
    </nav>
  );
}

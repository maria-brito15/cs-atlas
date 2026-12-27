"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = ["live", "matches", "events", "calendar", "teams", "players", "organizations", "transfers", "rankings", "compare", "news", "coverage"];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Primary">
      {NAV.map((n) => <Link key={n} href={`/${n}`} aria-current={path === `/${n}` || path.startsWith(`/${n}/`) ? "page" : undefined}>{n}</Link>)}
    </nav>
  );
}

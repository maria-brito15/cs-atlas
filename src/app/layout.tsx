import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { ThemePicker } from "./components/Client.tsx";
import { Nav } from "./components/Nav.tsx";

// downloaded at build time and served from this site, so visitors make no third-party request
const body = Barlow({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-body" });
const display = Barlow_Condensed({ subsets: ["latin", "latin-ext"], weight: ["600", "700"], variable: "--font-display" });

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "CS Atlas — competitive Counter-Strike data", template: "%s · CS Atlas" }, description: "Matches, teams, players, rankings and tournaments of competitive Counter-Strike, with sources." };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <body>
        {/* applies the saved theme before the first paint, so pages do not flash the default one */}
        <script dangerouslySetInnerHTML={{ __html: 'try{var t=localStorage.getItem("csatlas.theme");if(t)document.documentElement.dataset.theme=t}catch(e){}' }} />
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <div className="bar">
            <Link href="/" className="brand"><i aria-hidden="true" />CS<b>ATLAS</b></Link>
            <form action="/search" role="search"><input name="q" type="search" placeholder="Search teams, players, events…" aria-label="Search" maxLength={80} /></form>
            <ThemePicker />
          </div>
          <Nav />
        </header>
        <main id="main">{children}</main>
        <footer>
          <div>
            <p>Data: Valve Regional Standings (event data provided by HLTV.org), Wikidata (CC0), Steam Web API, PandaScore (schedule, broadcasts, team logos, player photos), Wikipedia (CC BY-SA). Independent project, not affiliated with Valve or HLTV.</p>
            <nav aria-label="Site"><Link href="/about">About</Link><Link href="/feedback">Feedback</Link><Link href="/coverage">Coverage and limitations</Link></nav>
          </div>
        </footer>
      </body>
    </html>
  );
}

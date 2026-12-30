import Link from "next/link";
import Logo, { LogoMark } from "./Logo";
import RankingsLink from "./RankingsLink";

// ---- Footer words: change these to edit the bottom of the page ----
const PROMISE = ["Your build,", "our promise."];
export const STORY = "Founded in Malé. Building for every island, no matter what.";
const NOTE = "Part prices are estimates. We confirm the final price with you before you pay.";
const LINKS: { title: string; links: [string, string][] }[] = [
  { title: "Build", links: [["Open the builder", "/builder"], ["Improve my PC", "/improve"], ["Ready builds", "/#builds"], ["What it checks", "/#checks"]] },
  { title: "Shop", links: [["Browse the shop", "/shop"], ["Sell a part", "/shop?tab=sell"], ["For shops", "/#shops"]] },
  { title: "MoboMV", links: [["Your account", "/account"], ["Contact us", "/#contact"]] },
];

// Circuit lines coming out of the logo chip. The other half is the same lines flipped.
const SIDE = ["M180 124H130L90 84H0", "M180 152H120L88 120H37", "M180 180H0", "M180 208H120L88 240H37", "M180 236H130L90 276H0"];
const TOP = ["M204 100V70L180 46V0", "M232 100V57", "M260 100V0", "M288 100V57", "M316 100V70L340 46V0"];
const color = (i: number) => (i % 2 ? "#fff" : "#ff3347");

function Chip() {
  const side = (
    <>
      {SIDE.map((d, i) => <path key={d} d={d} stroke={color(i)} />)}
      <circle cx="30" cy="120" r="7" stroke="#fff" /><circle cx="30" cy="240" r="7" stroke="#fff" />
    </>
  );
  const top = (
    <>
      {TOP.map((d, i) => <path key={d} d={d} stroke={color(i)} />)}
      <circle cx="232" cy="50" r="7" stroke="#fff" /><circle cx="288" cy="50" r="7" stroke="#fff" />
    </>
  );
  return (
    <svg className="footer-chip" viewBox="0 0 520 360" fill="none" strokeWidth="3" aria-hidden="true">
      <g>{side}</g><g transform="matrix(-1 0 0 1 520 0)">{side}</g>
      <g>{top}</g><g transform="matrix(1 0 0 -1 0 360)">{top}</g>
      <rect x="180" y="100" width="160" height="160" rx="14" fill="#0b0b0b" stroke="#fff" />
      <g transform="translate(195 115)" stroke="none"><LogoMark size={130} /></g>
    </svg>
  );
}

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-in">
        <div className="footer-top">
          <div>
            <h2>{PROMISE[0]} <span>{PROMISE[1]}</span></h2>
            <p className="footer-story">{STORY}</p>
            <div className="footer-actions">
              <Link href="/builder" className="btn primary big">Start a build</Link>
              <Link href="/shop" className="btn big">Browse the shop</Link>
            </div>
          </div>
          <Chip />
        </div>
        <nav className="footer-links" aria-label="Footer">
          {LINKS.map((g) => (
            <div key={g.title}>
              <h3>{g.title}</h3>
              <ul>{g.links.map(([name, href]) => <li key={href}><Link href={href}>{name}</Link></li>)}{g.title === "MoboMV" && <RankingsLink place="footer" />}</ul>
            </div>
          ))}
        </nav>
        <div className="footer-end">
          <Logo />
          <p>{NOTE}</p>
          <p>© 2026 MoboMV. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import HeroPreview from "@/components/HeroPreview";
import Logo from "@/components/Logo";
import SiteHeader from "@/components/SiteHeader";
import ShopCards from "@/components/ShopCards";
import CornerAd from "@/components/CornerAd";
import HeroText from "@/components/HeroText";
import ChecksIntro from "@/components/ChecksIntro";

const checks = [
  ["Socket", "The processor and motherboard have to use the same socket, or the chip will not fit."],
  ["Memory type", "DDR4 and DDR5 sticks do not swap. The board takes one or the other."],
  ["Board size", "ATX, micro-ATX and mini-ITX boards need a case built for them."],
  ["Graphics card size", "Big cards like the RTX 5090 can be too long or too thick for the case."],
  ["Cooling", "Tall air coolers and big radiators only fit in some cases."],
  ["Power", "The power supply has to fit the case and cover the processor and graphics card with room to spare."],
];

const parts = [
  ["Processor", "In the builder"], ["Motherboard", "In the builder"], ["Memory", "In the builder"],
  ["Graphics card", "In the builder"], ["Power supply", "In the builder"], ["Case", "In the builder"],
  ["Storage", "In the builder"], ["Cooling", "In the builder"],
];

export default function Home() {
  return (
    <div className="home">
      <SiteHeader />
      <CornerAd />
      <div className="hero">
        <section className="hero-grid">
          <div className="hero-copy">
            <HeroText />
            <div className="hero-actions">
              <Link href="/builder" className="btn primary big">Start a build</Link>
              <Link href="/shop?tab=sell" className="btn big">Sell a part</Link>
            </div>
          </div>
          <div className="hero-3d frame" aria-hidden="true"><HeroPreview /></div>
        </section>
      </div>

      <main>
        <section className="redband" id="checks">
          <div className="cream-card">
            <h2>What it checks for you</h2>
            <ChecksIntro />
            <dl className="rules">
              {checks.map(([t, d]) => (
                <div key={t}><dt>{t}</dt><dd>{d}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="band" id="parts">
          <h2>Parts you can pick</h2>
          <ul className="partlist">
            {parts.map(([n, s]) => (
              <li key={n}><span>{n}</span><small className={s === "Coming next" ? "soon" : ""}>{s}</small></li>
            ))}
          </ul>
        </section>

        <ShopCards />

        <section className="redband" id="shops">
          <div className="cream-card">
            <h2>Selling PC parts in the Maldives?</h2>
            <p className="lead">
              We are connecting with local shops so builders can see real stock and prices in
              rufiyaa. If you run a shop and want your parts listed, get in touch.
            </p>
            <p className="lead" style={{ marginTop: 16 }}>Got a used part to sell? List it in the MoboMV shop and we&apos;ll put it up once it&apos;s checked.</p>
            <div className="band-actions"><Link href="/shop?tab=sell" className="btn primary">Sell a part</Link></div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Logo />
        <p>Built in the Maldives. The parts and prices on this site are samples until shops list their own.</p>
        <p>© 2026 MoboMV. All rights reserved.</p>
      </footer>
    </div>
  );
}

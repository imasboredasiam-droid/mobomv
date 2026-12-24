import Link from "next/link";
import HeroPreview from "@/components/HeroPreview";
import Logo from "@/components/Logo";
import SiteHeader from "@/components/SiteHeader";
import ShopCards from "@/components/ShopCards";
import CornerAd from "@/components/CornerAd";

const checks = [
  ["Socket", "The processor and motherboard have to use the same socket, or the chip will not fit."],
  ["Memory type", "DDR4 and DDR5 sticks do not swap. The board takes one or the other."],
  ["Board size", "ATX, micro-ATX and mini-ITX boards need a case built for them."],
  ["Graphics card length", "Big cards like the RTX 5090 can be longer than the case allows."],
  ["Power", "The power supply has to cover the processor and graphics card with room to spare."],
];

const parts = [
  ["Processor", "In the builder"], ["Motherboard", "In the builder"], ["Memory", "In the builder"],
  ["Graphics card", "In the builder"], ["Power supply", "In the builder"], ["Case", "In the builder"],
  ["Storage", "Coming next"], ["Cooling", "Coming next"],
];

export default function Home() {
  return (
    <div className="account-page home">
      <SiteHeader />
      <CornerAd />
      <div className="hero">
        <section className="hero-grid">
          <div className="hero-copy">
            <h1>Pick the parts. See the PC. Know it fits.</h1>
            <p>
              MoboMV is a PC builder made in the Maldives. Choose a processor, graphics card and
              case, watch your build appear in 3D, and get a warning before you buy parts that
              do not work together.
            </p>
            <Link href="/builder" className="btn big">Start a build</Link>
          </div>
          <div className="hero-3d frame" aria-hidden="true"><HeroPreview /></div>
        </section>
      </div>

      <main>
        <section className="redband" id="checks">
          <div className="cream-card">
            <h2>Five things it checks for you</h2>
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
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Logo />
        <p>Built in the Maldives. The parts and prices on this site are samples until shops list their own.</p>
      </footer>
    </div>
  );
}

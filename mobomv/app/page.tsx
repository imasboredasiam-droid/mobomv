import Link from "next/link";
import HeroPreview from "@/components/HeroPreview";
import SiteGate from "@/components/SiteGate";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import LogoStreams from "@/components/LogoStream";
import ShopCards from "@/components/ShopCards";
import CornerAd from "@/components/CornerAd";
import HeroText from "@/components/HeroText";
import ChecksIntro from "@/components/ChecksIntro";
import ImproveBand from "@/components/ImproveBand";
import JoinBanner from "@/components/JoinBanner";
import ReadyBuilds from "@/components/ReadyBuilds";
import TopPcs from "@/components/TopPcs";
import Contact from "@/components/Contact";

const checks = [
  ["Socket", "The processor and motherboard have to use the same socket, or the chip will not fit."],
  ["Memory type", "DDR4 and DDR5 sticks do not swap. The board takes one or the other."],
  ["Board size", "ATX, micro-ATX and mini-ITX boards need a case built for them."],
  ["Graphics card size", "Big cards like the RTX 5090 can be too long or too thick for the case."],
  ["Cooling", "Tall air coolers and big radiators only fit in some cases."],
  ["Power", "The power supply has to fit the case and cover the processor and graphics card with room to spare."],
];

export default function Home() {
  return (
    <SiteGate>
    <div className="home">
      <SiteHeader />
      <CornerAd />
      <div className="hero">
        <section className="hero-grid">
          <div className="hero-copy">
            <HeroText />
            <div className="hero-actions">
              <Link href="/builder" className="btn primary big">Start a build</Link>
              <Link href="/improve" className="btn primary solid big">Improve my PC</Link>
            </div>
          </div>
          <div className="hero-3d frame" aria-hidden="true"><HeroPreview /></div>
        </section>
      </div>

      <main>
        <JoinBanner />
        <ImproveBand />
        <TopPcs />
        <section className="two-boxes" id="checks">
          <div className="box">
            <h2>What it does for you</h2>
            <ChecksIntro />
            <p className="box-lead">Pick your parts and MoboMV checks they work together before you spend a rufiyaa.</p>
            <dl className="rules compact">
              {checks.map(([t, d]) => (
                <div key={t}><dt>{t}</dt><dd>{d}</dd></div>
              ))}
            </dl>
            <p className="box-parts"><b>Parts it covers:</b> processor, motherboard, memory, graphics card, power supply, case, storage and cooling.</p>
          </div>
          <div className="box" id="builds">
            <h2>Your builds in action</h2>
            <p className="box-lead">Ready-made builds picked by MoboMV. Open one in 3D, then swap any part you like.</p>
            <ReadyBuilds />
          </div>
        </section>

        {/* Partner logos. Until you have some, the "Shops we work with" cards show here. */}
        <LogoStreams><ShopCards /></LogoStreams>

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
        <Contact />
      </main>

      <SiteFooter />
    </div>
    </SiteGate>
  );
}

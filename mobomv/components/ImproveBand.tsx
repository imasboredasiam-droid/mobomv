import Link from "next/link";

const STEPS = ["Send a screenshot of your specs", "Tell us your budget and what it's for", "Get the upgrades worth buying, in 3D"];

/** Homepage: the "Already have a PC?" box. */
export default function ImproveBand() {
  return (
    <section className="improve-band">
      <div>
        <h2>Already have a PC?</h2>
        <p className="box-lead">Get free advice from the MoboMV team on what to upgrade first.</p>
        <Link href="/improve" className="btn primary solid big">Improve my PC</Link>
      </div>
      <ol>{STEPS.map((s, i) => <li key={s}><b>{i + 1}</b>{s}</li>)}</ol>
    </section>
  );
}

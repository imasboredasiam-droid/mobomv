"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATS, get, mvr, type Cat } from "@/lib/parts";
import { useParts } from "@/lib/partsStore";
import { getPrebuilts, shownPrice, type Prebuilt } from "@/lib/prebuilts";

// The parts shown on each card, in this order (the rest are on the builder page).
const SHOW: Cat[] = ["cpu", "gpu", "ram", "board", "ssd", "psu", "case"];

export default function ReadyBuilds() {
  useParts(); // draw again when the parts list has loaded
  const [builds, setBuilds] = useState<Prebuilt[] | null>(null);
  useEffect(() => { getPrebuilts().then(setBuilds).catch(() => setBuilds([])); }, []);

  return (
    <>
      {builds === null && <p className="fine">Loading builds…</p>}
      {builds?.length === 0 && <p className="fine">Ready-made builds are coming soon.</p>}
      {!!builds?.length && (
        <ul className="ready-list">
          {builds.map((b) => (
            <li key={b.id} className="ready-card">
              <div className="ready-top">
                <div>
                  {b.label && <span className="ready-tag">{b.label}</span>}
                  <h3>{b.name}</h3>
                </div>
                <b className="ready-price">{mvr(shownPrice(b))}</b>
              </div>
              {b.note && <p className="ready-note">{b.note}</p>}
              <ul className="ready-parts">
                {SHOW.filter((c) => CATS[c] && b.selections[c] !== "none").map((c) => (
                  <li key={c}><span>{CATS[c].t}</span>{get(b.selections, c).n}</li>
                ))}
              </ul>
              <Link href={`/builder?ready=${encodeURIComponent(b.id)}`} className="btn primary">View build</Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/builder" className="own-build">Not quite your style? Build your own →</Link>
    </>
  );
}

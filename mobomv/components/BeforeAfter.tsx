"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Sel } from "@/lib/parts";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

/** Their PC now and after the upgrade, in 3D. Side by side on a computer. A phone shows one at a time, so it stays fast. */
export default function BeforeAfter({ now, after }: { now: Sel; after: Sel }) {
  const [wide, setWide] = useState<boolean | null>(null);
  const [show, setShow] = useState<"now" | "after">("after");
  useEffect(() => {
    const m = window.matchMedia("(min-width: 861px)"), set = () => setWide(m.matches);
    set(); m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);
  if (wide === null) return <div className="ba-3d hero-3d"><ChipLoader /></div>;

  if (!wide) return (
    <div>
      <div className="tabs" role="group" aria-label="Which PC to show">
        <button type="button" className="btn" aria-pressed={show === "now"} onClick={() => setShow("now")}>Now</button>
        <button type="button" className="btn" aria-pressed={show === "after"} onClick={() => setShow("after")}>After the upgrade</button>
      </div>
      <div className="ba-3d hero-3d"><Scene sel={show === "now" ? now : after} page /></div>
    </div>
  );
  return (
    <div className="ba-pair">
      <figure><figcaption>Now</figcaption><div className="ba-3d hero-3d"><Scene sel={now} page /></div></figure>
      <figure><figcaption>After the upgrade</figcaption><div className="ba-3d hero-3d"><Scene sel={after} page /></div></figure>
    </div>
  );
}

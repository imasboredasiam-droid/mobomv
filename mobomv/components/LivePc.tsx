"use client";
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import type { Sel } from "@/lib/parts";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });
const OPENED = "mobomv-3d-opened";

/** A PC in 3D anywhere on the site. It starts by itself when you scroll to it.
 *  tap: shows the picture first, and turns into 3D when pressed. Use it where there are several PCs:
 *  only one of them runs at a time, so phones stay fast. */
export default function LivePc({ sel, img, alt, tap = false }: { sel: Sel; img?: string; alt: string; tap?: boolean }) {
  const box = useRef<HTMLDivElement>(null), me = useId(), [on, setOn] = useState(false);
  useEffect(() => {
    if (tap) {
      const other = (e: Event) => { if ((e as CustomEvent).detail !== me) setOn(false); };
      window.addEventListener(OPENED, other);
      return () => window.removeEventListener(OPENED, other);
    }
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); eye.disconnect(); } }, { rootMargin: "200px" });
    eye.observe(box.current!);
    return () => eye.disconnect();
  }, [tap, me]);
  const start = () => { setOn(true); window.dispatchEvent(new CustomEvent(OPENED, { detail: me })); };
  return (
    <div ref={box} className="live-pc" role="group" aria-label={alt}>
      {on ? <><div className="hero-3d"><Scene sel={sel} page /></div><span className="turn-hint">Drag to turn</span></> : (
        <>
          {img ? <img src={img} alt={alt} width={800} height={600} loading="lazy" /> : <ChipLoader />}
          {tap && <button type="button" className="btn" onClick={start} aria-label={`Turn ${alt} in 3D`}>Turn in 3D</button>}
        </>
      )}
    </div>
  );
}

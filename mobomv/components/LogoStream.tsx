"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LogoMark } from "./Logo";
import { shownLogos, type LogoItem, type Which } from "@/lib/logos";
import { logoSize } from "@/lib/logoSize";

const SPEED = 105; // how fast the logos move, in pixels per second. Bigger is faster.

/** One logo. In dark mode it can turn white or swap to another logo. */
export function LogoImage({ logo, alt = logo.name }: { logo: Pick<LogoItem, "name" | "img" | "ratio" | "dark" | "darkRatio">; alt?: string }) {
  const other = logo.dark !== "" && logo.dark !== "white";
  const size = (ratio: number): CSSProperties => { const { w, h } = logoSize(ratio); return { width: `${w}em`, height: `${h}em` }; };
  return (
    <>
      <img className={other ? "on-light" : logo.dark === "white" ? "turn-white" : ""} src={logo.img} alt={alt} style={size(logo.ratio)} />
      {other && <img className="on-dark" src={logo.dark} alt={alt} style={size(logo.darkRatio)} />}
    </>
  );
}

// Circuit lines in the corners, the same ones on every corner, only flipped.
function Lines({ corner }: { corner: string }) {
  return (
    <svg className={`stream-lines ${corner}`} viewBox="0 0 320 236" aria-hidden="true">
      <path d="M0 36H150L190 76H296" /><circle cx="304" cy="76" r="8" />
      <path className="r" d="M0 66H136L176 106H232" /><circle className="r" cx="240" cy="106" r="8" />
      <path d="M0 96H122L162 136H176" /><circle cx="184" cy="136" r="8" />
    </svg>
  );
}

function Stream({ which, logos }: { which: Which; logos: LogoItem[] }) {
  const box = useRef<HTMLDivElement>(null), one = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState({ copies: 1, seconds: 30 });

  // Repeat the logos until they fill the screen, then once more, so the line never has a gap.
  useEffect(() => {
    const measure = () => {
      const wide = one.current?.offsetWidth ?? 0, room = box.current?.offsetWidth ?? 0;
      if (!wide || !room) return;
      const copies = Math.ceil(room / wide);
      setFit({ copies, seconds: (wide * copies) / SPEED });
    };
    measure();
    const watch = new ResizeObserver(measure);
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, [logos]);

  return (
    <section className="stream" id={which}>
      {["tl", "tr", "bl", "br"].map((c) => <Lines key={c} corner={c} />)}
      <h2>{which === "partners" ? <><LogoMark size={64} />Partners</> : "Trusted by"}</h2>
      <div className="stream-box" ref={box}>
        <div className="stream-track" style={{ animationDuration: `${fit.seconds}s` }}>
          {Array.from({ length: fit.copies * 2 }, (_, copy) => (
            <ul key={copy} ref={copy ? undefined : one} aria-hidden={copy > 0}>
              {logos.map((l) => (
                <li key={l.id}>
                  {l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined}><LogoImage logo={l} /></a> : <LogoImage logo={l} />}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The moving logos you manage in Admin > Partner logos. What is inside it shows only while there are no partners yet. */
export default function LogoStreams({ children }: { children?: React.ReactNode }) {
  const [shown, setShown] = useState<Record<Which, LogoItem[]> | null>(null);
  useEffect(() => { shownLogos().then(setShown).catch(() => setShown({ partners: [], trusted: [] })); }, []);
  if (!shown) return null;
  return (
    <>
      {shown.partners.length ? <Stream which="partners" logos={shown.partners} /> : children}
      {shown.trusted.length > 0 && <Stream which="trusted" logos={shown.trusted} />}
    </>
  );
}

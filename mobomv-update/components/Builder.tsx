"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { CATS, DEFAULT_SEL, check, mvr, total, type Cat, type Sel } from "@/lib/parts";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => null });

export default function Builder() {
  const [sel, setSel] = useState<Sel>(DEFAULT_SEL);
  const { list, bad, problems } = check(sel);
  return (
    <div className="builder">
      <div className="stage" aria-label="3D view of your PC">
        <Scene sel={sel} />
        <p className="stage-hint">Drag to rotate. Scroll or pinch to zoom.</p>
      </div>
      <aside className="panel">
        <div className={"verdict" + (problems ? " bad" : "")} role="status">
          {problems ? `${problems} ${problems > 1 ? "problems" : "problem"} to fix` : "All parts work together"}
        </div>
        <ul className="checks">
          {list.map((x, i) => (
            <li key={i} className={x.ok ? "ok" : "no"}>
              <span aria-hidden="true">{x.ok ? "✓" : "✗"}</span>
              <span>{x.text}</span>
            </li>
          ))}
        </ul>
        {(Object.keys(CATS) as Cat[]).map((c) => (
          <fieldset key={c} className="group">
            <legend>{CATS[c].t}</legend>
            {CATS[c].o.map((o) => {
              const on = sel[c] === o.id;
              return (
                <button key={o.id} type="button" className={"opt" + (on ? " on" : "") + (on && bad[c] ? " bad" : "")} aria-pressed={on} onClick={() => setSel({ ...sel, [c]: o.id })}>
                  <span><b>{o.n}</b><small>{o.s}</small></span>
                  <em>{mvr(o.p)}</em>
                </button>
              );
            })}
          </fieldset>
        ))}
        <div className="total"><span>Total</span><span>{mvr(total(sel))}</span></div>
        <p className="fine">Sample parts with rough prices in MVR. Stock and prices from shops in Malé will replace these.</p>
      </aside>
    </div>
  );
}

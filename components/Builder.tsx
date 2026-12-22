"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { CATS, DEFAULT_SEL, check, mvr, total, type Cat, type Sel } from "@/lib/parts";
import { AlertIcon, CheckIcon } from "./Icons";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => null });

export default function Builder() {
  const [sel, setSel] = useState<Sel>(DEFAULT_SEL);
  const { list, bad, problems } = check(sel);
  const status = problems ? `${problems} ${problems > 1 ? "problems" : "problem"} to fix` : "All parts fit";
  return (
    <div className="builder">
      <div className="stage" aria-label="3D view of your PC">
        <Scene sel={sel} />
        <div className={"badge" + (problems ? " bad" : "")} role="status">
          <span className="ic">{problems ? <AlertIcon /> : <CheckIcon />}</span>
          {status}
        </div>
        <p className="stage-hint">Drag to rotate. Pinch or scroll to zoom.</p>
      </div>
      <aside className="panel">
        <ul className="checks" aria-label="Compatibility checks">
          {list.map((x, i) => (
            <li key={i} className={x.ok ? "ok" : "no"}>
              <span className="ic">{x.ok ? <CheckIcon /> : <AlertIcon />}</span>
              <span>{x.ok ? x.text : <><b>{x.title}: doesn’t fit.</b> {x.text}</>}</span>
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
                  <i className="dot" aria-hidden="true" />
                  <span className="opt-text"><b>{o.n}</b><small>{o.s}</small></span>
                  <em>{mvr(o.p)}</em>
                </button>
              );
            })}
          </fieldset>
        ))}
        <div className="total"><span>Total</span><span className="mono">{mvr(total(sel))}</span></div>
        <p className="fine">Sample parts with rough prices in MVR. Stock and prices from shops in Malé will replace these. Case model: <a href="https://sketchfab.com/3d-models/lain-li-pc-case-01c658e1f7f34a0b9e99ab45b987206b">Lain Li PC Case</a> by TCF, <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>, compressed.</p>
      </aside>
    </div>
  );
}

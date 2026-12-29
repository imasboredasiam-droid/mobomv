"use client";
import { CASE_COLORS, CATS, onSale, partPrice, type Cat, type Sel } from "@/lib/parts";

/** One dropdown for every part, and the case colour. */
export default function PartPicks({ sel, onPick, prices = true }: { sel: Sel; prices?: boolean; onPick: (key: Cat | "color", id: string) => void }) {
  return (
    <>
      {(Object.keys(CATS) as Cat[]).map((c) => (
        <label key={c}>{CATS[c].t}
          <select value={sel[c]} onChange={(e) => onPick(c, e.target.value)}>
            {onSale(c, sel[c]).map((o) => <option key={o.id} value={o.id}>{o.n}{prices && `, ${partPrice(o.n, o.p)}`}</option>)}
          </select>
        </label>
      ))}
      <label>Case colour
        <select value={sel.color ?? "black"} onChange={(e) => onPick("color", e.target.value)}>
          {CASE_COLORS.map((k) => <option key={k.id} value={k.id}>{k.n}</option>)}
        </select>
      </label>
    </>
  );
}

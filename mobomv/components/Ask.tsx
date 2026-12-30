"use client";
import { useId } from "react";
import type { Field, Form } from "@/lib/partForm";

/** One question about a part, like its height in mm. Used in Admin > Parts and in Admin > Paste a build. */
export default function Ask({ x, form, set }: { x: Field; form: Form; set: (key: string, value: string) => void }) {
  const v = form[x.key] ?? "", help = x.help && <small className="field-help">{x.help}</small>, list = useId();
  if (x.kind === "many") {
    const on = v.split(",").filter(Boolean);
    return (
      <fieldset className="pick-many"><legend>{x.label}</legend>
        {x.options.map(([o, name]) => <label key={o} className="check-line"><input type="checkbox" checked={on.includes(o)} onChange={(e) => set(x.key, x.options.map(([y]) => y).filter((y) => (y === o ? e.target.checked : on.includes(y))).join(","))} />{name}</label>)}
        {help}
      </fieldset>
    );
  }
  return (
    <label>{x.label}{x.kind === "number" && ` (${x.unit})`}{x.optional && " (optional)"}
      {x.kind === "choice" ? <select value={v} onChange={(e) => set(x.key, e.target.value)}>{v === "" && <option value="">Choose…</option>}{x.options.map(([o, name]) => <option key={o} value={o}>{name}</option>)}</select>
        : <input value={v} inputMode={x.kind === "number" ? "decimal" : undefined} list={x.kind === "text" ? list : undefined} placeholder={x.kind === "text" ? `e.g. ${x.list[0]}` : undefined} onChange={(e) => set(x.key, e.target.value)} />}
      {x.kind === "text" && <datalist id={list}>{x.list.map((o) => <option key={o} value={o} />)}</datalist>}
      {help}
    </label>
  );
}

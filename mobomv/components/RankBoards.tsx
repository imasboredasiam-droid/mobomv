"use client";
import { useState, type FormEvent } from "react";
import { mvr } from "@/lib/parts";
import { board, MAX_BOARDS, ruleText, type Board, type Ranked } from "@/lib/rankBoard";

const BY = { votes: "Most votes", points: "Most benchmark points", price: "Lowest price" } as const;
type Form = Omit<Board, "max"> & { max: string; isNew: boolean };
const blank = (): Form => ({ id: `c${Date.now().toString(36)}`, name: "", by: "votes", max: "", pick: false, note: "", isNew: true });

/** Admin > Rankings: add, change, move and remove the categories. */
export default function RankBoards({ boards, pcs, onSave }: { boards: Board[]; pcs: Ranked[]; onSave: (b: Board[], done: string) => Promise<boolean> }) {
  const [f, setF] = useState<Form | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  async function save(list: Board[], done: string) {
    setBusy(true);
    try { return await onSave(list, done); } finally { setBusy(false); }
  }
  const read = (x: Form): Board => { const max = Math.round(Number(x.max.replace(/[^\d.]/g, ""))); return { id: x.id, name: x.name.trim(), by: x.by, max: max > 0 ? max : null, pick: x.pick, note: x.note.trim() }; };
  async function submit(e: FormEvent) {
    e.preventDefault();
    const b = read(f!);
    if (!b.name) return setMsg("Give the category a name.");
    if (boards.some((x) => x.id !== b.id && x.name.toLowerCase() === b.name.toLowerCase())) return setMsg("There is already a category with that name.");
    setMsg("");
    if (await save(f!.isNew ? [...boards, b] : boards.map((x) => (x.id === b.id ? b : x)), `${b.name} is saved.${f!.isNew && b.pick ? " Press Change on a PC to put it in." : ""}`)) setF(null);
  }
  function move(i: number, by: number) {
    const list = [...boards]; [list[i], list[i + by]] = [list[i + by], list[i]];
    save(list, "The order is saved.");
  }
  return (
    <div className="subcard">
      <h2>Categories</h2>
      <p>They show on the rankings page in this order. A category with no PCs in it stays hidden.</p>
      {boards.map((b, i) => (
        <div key={b.id} className="board-row">
          <div><b>{b.name}</b><span>{BY[b.by]}{b.max !== null && `, up to ${mvr(b.max)}`}{b.pick && ", only PCs you pick"}. {board(b, pcs).length} in it now.</span></div>
          <div className="row-actions">
            <button type="button" className="btn" aria-label={`Move ${b.name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn" aria-label={`Move ${b.name} down`} disabled={busy || i === boards.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setMsg(""); setF({ ...b, max: b.max === null ? "" : String(b.max), isNew: false }); }}>Edit</button>
            <button type="button" className="btn" disabled={busy || boards.length === 1} title={boards.length === 1 ? "The rankings need at least one category" : undefined}
              onClick={() => { if (window.confirm(`Remove the category ${b.name}? The PCs in it stay on the rankings.`)) { if (f?.id === b.id) setF(null); save(boards.filter((x) => x.id !== b.id), `${b.name} is removed.`); } }}>Remove</button>
          </div>
        </div>
      ))}
      {!f && <button type="button" className="btn primary" disabled={busy || boards.length >= MAX_BOARDS} onClick={() => { setMsg(""); setF(blank()); }}>Add a category</button>}
      {f && (
        <form onSubmit={submit} className="board-form">
          <h3>{f.isNew ? "New category" : "Edit category"}</h3>
          <div className="pick-grid">
            <label>Name<input required maxLength={30} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Best student PC" /></label>
            <label>Who comes first?
              <select value={f.by} onChange={(e) => setF({ ...f, by: e.target.value as Board["by"] })}>{Object.entries(BY).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            </label>
            <label>Which PCs are in it?
              <select value={f.pick ? "pick" : "all"} onChange={(e) => setF({ ...f, pick: e.target.value === "pick" })}><option value="all">Every PC</option><option value="pick">Only the ones I pick</option></select>
            </label>
            <label>Price limit in MVR (optional)<input inputMode="numeric" maxLength={9} value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} placeholder="No limit" /></label>
          </div>
          <label>Your own text under the name (optional)<input maxLength={140} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <p className="field-help">Visitors will read: &ldquo;{ruleText(read(f))}&rdquo;</p>
          {msg && <p role="alert" className="warn">{msg}</p>}
          <div className="row-actions"><button type="submit" className="btn primary" disabled={busy}>{f.isNew ? "Add category" : "Save category"}</button><button type="button" className="btn" onClick={() => setF(null)}>Cancel</button></div>
        </form>
      )}
    </div>
  );
}

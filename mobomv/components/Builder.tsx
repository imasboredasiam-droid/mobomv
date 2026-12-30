"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { getSavedBuilds, saveBuild, updateBuild, type SavedBuild } from "@/lib/builds";
import { keepBuild, keptBuild, SIGN_IN } from "@/lib/keep";
import { getPrebuilt } from "@/lib/prebuilts";
import { getRankedOne } from "@/lib/rankings";
import { atPrice, CASE_COLORS, CATS, DEFAULT_SEL, check, fee, feeName, get, mvr, onSale, partPrice, powerDraw, powerNeed, startSel, toSel, total, type Cat, type Sel } from "@/lib/parts";
import { useParts } from "@/lib/partsStore";
import { AlertIcon, CheckIcon } from "./Icons";
import ReviewOrder from "./ReviewOrder";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

export default function Builder() {
  const [sel, setSel] = useState<Sel>(DEFAULT_SEL);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [saved, setSaved] = useState<SavedBuild[]>([]);
  const [saveMessage, setSaveMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [opening, setOpening] = useState(false); // a ready-made build is on its way
  const [orderFirst, setOrderFirst] = useState(false); // phones: the price and the order button come before the parts

  // When the parts list has loaded, start with parts that are still sold. A build that was already changed is left alone.
  const { state } = useParts();
  useEffect(() => { if (state === "ready") setSel((s) => (s === DEFAULT_SEL ? startSel() : s)); }, [state]);

  // Opened from "View build" on the homepage.
  useEffect(() => {
    const ready = new URLSearchParams(window.location.search).get("ready");
    if (!ready) return;
    setOpening(true); setOrderFirst(true);
    getPrebuilt(ready).then((b) => {
      if (!b) return setSaveMessage("That ready-made build was not found.");
      setSel(atPrice(b.selections, b.price)); // the total is the same as on the homepage
      setSaveMessage(`Showing ${b.name}. Swap any part to make it yours.`);
    }).catch(() => setSaveMessage("Could not load that build.")).finally(() => setOpening(false));
  }, []);

  // Back from signing in: the PC they were building is still here.
  useEffect(() => {
    const kept = new URLSearchParams(window.location.search).has("back") ? keptBuild() : null;
    if (!kept) return;
    setSel(kept); setOrderFirst(true);
    setSaveMessage("You're signed in, and your build is still here.");
  }, []);

  // Opened from "Build one like this" on the rankings.
  useEffect(() => {
    const rank = new URLSearchParams(window.location.search).get("rank");
    if (!rank) return;
    getRankedOne(rank).then((p) => {
      if (!p) return setSaveMessage("That PC is not on the rankings any more.");
      setSel(p.sel);
      setSaveMessage(`Showing the closest match to ${p.name}'s PC. Swap any part to make it yours.`);
    }).catch(() => setSaveMessage("Could not load that PC."));
  }, []);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (user) => {
      setUserEmail(user?.email ?? null);
      setAuthReady(true);
      if (user) {
        try {
          const builds = await getSavedBuilds();
          setSaved(builds);
          // Opened from the account page with "Edit".
          const wanted = new URLSearchParams(window.location.search).get("build");
          const found = builds.find((b) => b.id === wanted);
          if (found) {
            setSel(toSel(found.selections));
            setEditId(found.id);
            setSaveMessage(`Editing ${found.name}.`);
          }
        }
        catch { setSaveMessage("Could not load your saved builds."); }
      } else {
        setSaved([]);
        setEditId(null);
      }
    });
  }, []);

  async function handleSave() {
    if (!auth?.currentUser) return;
    setSaving(true);
    setSaveMessage("");
    try {
      if (editId) await updateBuild(editId, sel, total(sel));
      else await saveBuild(`My PC build ${new Date().toLocaleDateString()}`, sel, total(sel));
      setSaved(await getSavedBuilds());
      setSaveMessage("Build saved to your account.");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Could not save build.");
    } finally { setSaving(false); }
  }

  function loadBuild(build: SavedBuild) {
    setSel(toSel(build.selections));
    setEditId(build.id);
    setSaveMessage(`Editing ${build.name}.`);
  }
  const { list, bad, problems } = check(sel);
  const draw = powerDraw(sel), need = powerNeed(sel), psu = get(sel, "psu").w!;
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
      <aside className={"panel" + (orderFirst ? " order-first" : "")}>
        <div className="panel-parts">
          {problems > 0 && (
            <ul className="checks" aria-label="Problems to fix">
              {list.filter((x) => !x.ok).map((x, i) => (
                <li key={i} className="no">
                  <span className="ic"><AlertIcon /></span>
                  <span><b>{x.title}: needs fixing.</b> {x.text}</span>
                </li>
              ))}
            </ul>
          )}
          <details className="checks-all">
            <summary>See all {list.length} checks</summary>
            <ul className="checks" aria-label="Compatibility checks">
              {list.map((x, i) => (
                <li key={i}>
                  <span className="ic">{x.ok ? <CheckIcon /> : <AlertIcon />}</span>
                  <span>{x.text}</span>
                </li>
              ))}
            </ul>
          </details>
          {(Object.keys(CATS) as Cat[]).map((c) => (
            <fieldset key={c} className="group">
              <legend>{CATS[c].t}</legend>
              {c === "case" && (
                <div className="swatches" role="group" aria-label="Case colour">
                  {CASE_COLORS.map((k) => (
                    <button key={k.id} type="button" className="swatch" aria-pressed={(sel.color ?? "black") === k.id} onClick={() => setSel({ ...sel, color: k.id })}>
                      <i style={{ background: k.id === "white" ? "#e6e7ea" : "#24262c" }} aria-hidden="true" />{k.n}
                    </button>
                  ))}
                </div>
              )}
              {onSale(c, sel[c]).map((o) => {
                const on = sel[c] === o.id;
                return (
                  <button key={o.id} type="button" className={"opt" + (on ? " on" : "") + (on && bad[c] ? " bad" : "")} aria-pressed={on} onClick={() => setSel({ ...sel, [c]: o.id })}>
                    <i className="dot" aria-hidden="true" />
                    <span className="opt-text"><b>{o.n}</b><small>{o.s}</small>{o.shop && <small className="from-shop">From {o.shop}</small>}</span>
                    <em>{partPrice(o.n, o.p)}</em>
                  </button>
                );
              })}
            </fieldset>
          ))}
          {userEmail && saved.length > 0 && (
            <section className="group" aria-label="Your saved builds">
              <h2>Your saved builds</h2>
              {saved.map((build) => <button type="button" className={"opt" + (build.id === editId ? " on" : "")} key={build.id} onClick={() => loadBuild(build)}><span className="opt-text"><b>{build.name}</b></span><em>{mvr(build.totalMvr)}</em></button>)}
            </section>
          )}
          <p className="fine">Prices in MVR are estimates. We confirm the final price with you. The 3D view is a simplified drawing, not the exact product.</p>
        </div>

        <div className="summary">
          {fee(sel) !== 0 && <div className="power" style={{ marginBottom: 4 }}><span>{feeName(fee(sel))}</span><b>{mvr(fee(sel))}</b></div>}
          <div className="total"><span>Total</span><span className="mono">{state === "loading" || opening ? "…" : mvr(total(sel))}</span></div>
          <div className="power"><span>Power draw (estimate)</span><b>~{draw}W · PSU {psu}W</b></div>
          <div className="power-bar" aria-hidden="true"><i className={psu < need ? "over" : ""} style={{ width: `${Math.min(100, Math.round((draw / psu) * 100))}%` }} /></div>
          <div className="summary-actions">
            <div className="wide"><ReviewOrder sel={sel} signedIn={!!userEmail} /></div>
            {userEmail ? (
              <button type="button" className="btn wide" onClick={handleSave} disabled={saving}>{saving ? "Saving…" : editId ? "Save changes" : "Save this build"}</button>
            ) : authReady ? (
              <Link href={SIGN_IN} className="btn wide" onClick={() => keepBuild(sel)}>Sign in to save this build</Link>
            ) : null}
          </div>
          {saveMessage && <p className="signed-in" role="status">{saveMessage}</p>}
          {userEmail && <p className="signed-in">Signed in as {userEmail}</p>}
        </div>
      </aside>
    </div>
  );
}

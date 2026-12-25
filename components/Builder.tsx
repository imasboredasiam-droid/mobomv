"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { getSavedBuilds, saveBuild, updateBuild, type SavedBuild } from "@/lib/builds";
import { CATS, DEFAULT_SEL, check, mvr, total, type Cat, type Sel } from "@/lib/parts";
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
            setSel({ ...DEFAULT_SEL, ...found.selections } as Sel);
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
    setSel({ ...DEFAULT_SEL, ...build.selections } as Sel);
    setEditId(build.id);
    setSaveMessage(`Editing ${build.name}.`);
  }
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
        <ReviewOrder sel={sel} signedIn={!!userEmail} />
        <section className="group" aria-label="Save your build">
          <h2>{userEmail ? `Signed in as ${userEmail}` : "Save your build"}</h2>
          {userEmail ? (
            <>
              <button type="button" className="opt on" onClick={handleSave} disabled={saving}>{saving ? "Saving…" : editId ? "Save changes" : "Save this build"}</button>
              {saved.length > 0 && <div>
                <p>Saved builds</p>
                {saved.map((build) => <button type="button" className="opt" key={build.id} onClick={() => loadBuild(build)}><span className="opt-text"><b>{build.name}</b></span><em>{mvr(build.totalMvr)}</em></button>)}
              </div>}
            </>
          ) : authReady ? <p><Link href="/account">Sign in or create an account</Link> to save your build.</p> : <p>Checking your account…</p>}
          {saveMessage && <p role="status">{saveMessage}</p>}
        </section>
        <p className="fine">Sample parts with rough prices in MVR. Stock and prices from shops in Malé will replace these. Case model: <a href="https://sketchfab.com/3d-models/lain-li-pc-case-01c658e1f7f34a0b9e99ab45b987206b">Lain Li PC Case</a> by TCF, <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>, compressed.</p>
      </aside>
    </div>
  );
}

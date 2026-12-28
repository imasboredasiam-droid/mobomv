"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { shrinkShot } from "@/lib/improve";
import { check, mvr, startSel, type Sel } from "@/lib/parts";
import { useParts } from "@/lib/partsStore";
import { daysLeft, feeLine, feeNow, type Fee } from "@/lib/memberFee";
import { getFee, getMe, join, type Member } from "@/lib/members";
import { phone } from "@/lib/phone";
import { getMyBuildsSent, sendBuild, type Submission } from "@/lib/submissions";
import AuthPanel from "./AuthPanel";
import ChipLoader from "./ChipLoader";
import PartPicks from "./PartPicks";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

/** One picture: pick it, shrink it, show it. */
function Picture({ label, help, img, onImg, onError }: { label: string; help: string; img: string; onImg: (i: string) => void; onError: (m: string) => void }) {
  async function pick(file?: File) {
    onImg(""); onError("");
    if (file) try { onImg(await shrinkShot(file, 430_000)); } catch { onError("That picture could not be opened. Try a normal screenshot or a JPG photo."); }
  }
  return (
    <>
      <label className="drop">{label}<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
      {img && <img className="shot" src={img} alt="The picture you picked" />}
      <p className="field-help">{help}</p>
    </>
  );
}

/** Step 1: become a member. */
function Join({ fee, onJoined, onFee }: { fee: Fee; onJoined: () => void; onFee: () => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const due = feeNow(fee, Date.now()), left = daysLeft(fee, Date.now());
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (feeNow(fee, Date.now()) !== due) { onFee(); return setMsg("The price has just changed. Look at it again, then press the button."); }
    setBusy(true); setMsg("");
    try { await join(d.name.trim(), d.phone.trim(), due); onJoined(); }
    catch { setMsg("That did not work. Refresh the page and try again."); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="join-form">
      <label>Username (everyone sees this)<input name="name" required maxLength={24} pattern=".*\S.*" title="Type a username" placeholder="Not your full name" /></label>
      <label>WhatsApp or Viber number<input name="phone" type="tel" required maxLength={20} placeholder="Only MoboMV sees this" /></label>
      {msg && <p role="alert" className="warn">{msg}</p>}
      <button type="submit" className="btn primary solid big" disabled={busy}>{busy ? "Please wait…" : due ? `Become a member for ${mvr(due)}` : "Become a member for free"}</button>
      <p>{due ? "You pay once and stay a member for good. Next, you see how to pay." : left ? <><b>{left}.</b> Join now and you stay a member for good, for free.</> : null}</p>
    </form>
  );
}
/** Step 2, only when it costs money: how to pay, and the slip goes to your WhatsApp. */
function Pay({ me, fee }: { me: Member; fee: Fee }) {
  const text = `Hi MoboMV! Here is my slip for the ${mvr(me.fee)} membership.\nUsername: ${me.name}\nEmail: ${me.email}`;
  return (
    <div className="pay">
      <h2>Send your {mvr(me.fee)} slip</h2>
      <p className="pay-how">{fee.how}</p>
      <a className="btn primary solid big" href={`https://wa.me/${phone(fee.whatsapp)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Send the slip on WhatsApp</a>
      <p>Your message is already written. Add the slip to it, then send. If WhatsApp doesn&apos;t open, send it to {fee.whatsapp}.</p>
      <p><b>You can carry on now.</b> Submit your build below, and it goes on the ranks after we see your payment.</p>
    </div>
  );
}

const STATUS = { Waiting: "MoboMV is checking it", Allowed: "On the rankings", Refused: "Not added" } as const;

/** Join, pay if it costs money, then pick the parts, see the PC in 3D and send it to you. */
export default function SubmitBuild() {
  const { state } = useParts();
  const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(!auth);
  const [mine, setMine] = useState<Submission[]>([]);
  const [fee, setFee] = useState<Fee | null>(null), [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<Sel>(startSel), touched = useRef(false);
  const [photo, setPhoto] = useState(""), [me, setMe] = useState<Member | null | undefined>(undefined); // undefined = not known yet
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [sent, setSent] = useState(false);

  const load = () => getMyBuildsSent().then(setMine).catch(() => {});
  useEffect(() => { getFee().then(setFee).catch(() => setFailed(true)); }, []);
  useEffect(() => { if (state === "ready" && !touched.current) setSel(startSel()); }, [state]);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => { setUser(next); setReady(true); if (next) load(); else { setMine([]); setMe(undefined); } });
  }, []);
  useEffect(() => { if (user && fee) getMe(fee).then(setMe).catch(() => setFailed(true)); }, [user, fee]);

  const problems = check(sel).list.filter((x) => !x.ok);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!photo) return setMsg("Add a photo of your PC, so we know it's real.");
    const price = Math.round(Number((d.price ?? "").replace(/[^\d.]/g, "")));
    setBusy(true); setMsg("");
    try {
      await sendBuild({ name: d.name.trim(), parts: d.parts.trim(), phone: me!.phone, price: price > 0 && price <= 1_000_000 ? price : null, sel }, photo);
      form.reset(); setPhoto(""); setSent(true); window.scrollTo({ top: 0, behavior: "smooth" });
      await load();
    } catch { setMsg("Your build could not be sent. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="card extra-wide submit">
      <h1>{me ? "Submit my build" : "Join the nation's first 3D build ranks"}</h1>
      <p className="improve-lead">{me?.status === "Active" ? <><b className="member-tag">Member</b> Put your PC on the Maldives rankings, in 3D.</> : <>Get your PC in 3D, get votes and climb the ranks. {fee && !me && feeLine(fee, Date.now())}</>}</p>

      {mine.length > 0 && (
        <div className="subcard">
          <h2>Your builds</h2>
          {mine.map((s) => (
            <p key={s.id}><b>{s.name}</b>: {STATUS[s.status]}.{" "}{s.status === "Allowed" && <Link href={`/rankings?pc=${encodeURIComponent(s.id)}`}>See it</Link>}{s.status === "Refused" && s.why}</p>
          ))}
        </div>
      )}
      {!ready && <p role="status">Loading…</p>}
      {failed && <p role="alert" className="warn">This page could not load. Refresh it to try again.</p>}
      {ready && !user && <div className="submit-sign"><p><b>Sign in first to become a member.</b></p><AuthPanel /></div>}
      {user && fee && me === null && <Join fee={fee} onJoined={() => getMe(fee).then(setMe).catch(() => setFailed(true))} onFee={() => setFee({ ...fee })} />}
      {user && fee && me?.status === "Waiting" && <Pay me={me} fee={fee} />}
      {user && me && sent && (
        <div className="sent" role="status">
          <h2>Got it!</h2>
          <p>The MoboMV team will check your build. You can see here when it&apos;s on the rankings.</p>
          <button type="button" className="btn" onClick={() => setSent(false)}>Submit another build</button>
        </div>
      )}
      {user && me && !sent && (
        <form onSubmit={submit}>
          <div className="photo-tool">
            <div>
              <label>Username (everyone sees this)<input name="name" required maxLength={24} defaultValue={me.name} /></label>
              <label>Your parts, one on each line<textarea name="parts" required maxLength={300} rows={5} placeholder={"Ryzen 5 5600\nRTX 4060\n16 GB memory"} /></label>
              <label>What your PC cost in MVR (optional, everyone sees this)<input name="price" inputMode="numeric" maxLength={9} placeholder="11500" /></label>
              <Picture label="A photo of your PC" help="Only MoboMV sees it. We delete it after we check your build." img={photo} onImg={setPhoto} onError={setMsg} />
            </div>
            <div className="photo-side">
              <div className="hero-3d frame"><Scene sel={sel} page /></div>
              <p className="field-help" style={{ marginTop: 8 }}>This is your PC in 3D. Drag to turn it.</p>
            </div>
          </div>
          <h2>Make the 3D look like your PC</h2>
          <p>Pick the closest parts. If yours is not on the list, take one that looks like it.</p>
          <div className="pick-grid"><PartPicks prices={false} sel={sel} onPick={(k, id) => { touched.current = true; setSel({ ...sel, [k]: id }); }} /></div>
          {problems.length > 0 && <p role="alert" className="warn"><b>These don&apos;t fit together:</b> {problems.map((p) => p.text).join(". ")}. Pick others for the 3D.</p>}
          {msg && <p role="alert" className="warn">{msg}</p>}
          <button type="submit" className="btn primary solid big" disabled={busy || problems.length > 0}>{busy ? "Sending…" : "Submit my build"}</button>
        </form>
      )}
    </section>
  );
}

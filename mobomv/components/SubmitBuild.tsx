"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { shrinkShot } from "@/lib/improve";
import { daysLeft, feeLine, feeNow, type Fee } from "@/lib/memberFee";
import { getFee, getMe, join, type Member } from "@/lib/members";
import { DEFAULT_SEL, mvr } from "@/lib/parts";
import { sendBuild } from "@/lib/submissions";
import AuthPanel from "./AuthPanel";
import LivePc from "./LivePc";
import PaySlip from "./PaySlip";
import Verified from "./Verified";

/** One picture: pick it, shrink it, show it. */
function Picture({ label, help, img, onImg, onError }: { label: string; help: string; img: string; onImg: (i: string) => void; onError: (m: string) => void }) {
  async function pick(file?: File) {
    onImg(""); onError("");
    if (file) try { onImg(await shrinkShot(file, 430_000)); } catch { onError("That picture could not be opened. Try a JPG photo."); }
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
      <p>{due ? "You pay once and stay a member for good. Next, you see how to pay." : left ? <><b>{left}.</b> Join now and you stay a verified member for good, for free.</> : null}</p>
    </form>
  );
}

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Indian/Maldives" });

/** Join, pay if it costs money, and only then send the photos. You build the PC in 3D in Admin > Rankings. */
export default function SubmitBuild() {
  const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(!auth);
  const [fee, setFee] = useState<Fee | null>(null), [failed, setFailed] = useState(false);
  const [me, setMe] = useState<Member | null | undefined>(undefined); // undefined = not known yet
  const [photo, setPhoto] = useState(""), [inside, setInside] = useState("");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [sent, setSent] = useState(false);

  useEffect(() => { getFee().then(setFee).catch(() => setFailed(true)); }, []);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => { setUser(next); setReady(true); if (!next) setMe(undefined); });
  }, []);
  useEffect(() => { if (user && fee) getMe(fee).then(setMe).catch(() => setFailed(true)); }, [user, fee]);
  // While you check the payment, this page looks again now and then, so it opens by itself.
  const waiting = me?.status === "Waiting";
  useEffect(() => {
    if (!waiting || !fee) return;
    const again = setInterval(() => { if (!document.hidden) getMe(fee).then((m) => { if (m?.status !== "Waiting") setMe(m); }).catch(() => {}); }, 30_000);
    return () => clearInterval(again);
  }, [waiting, fee]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!photo || !inside) return setMsg("Add both photos, so we can build your PC in 3D.");
    const price = Math.round(Number((d.price ?? "").replace(/[^\d.]/g, "")));
    setBusy(true); setMsg("");
    try {
      await sendBuild({ name: d.name.trim(), parts: d.parts.trim(), phone: me!.phone, price: price > 0 && price <= 1_000_000 ? price : null }, photo, inside);
      form.reset(); setPhoto(""); setInside(""); setSent(true); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setMsg("Your build could not be sent. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="card extra-wide submit">
      <h1>{me?.status === "Active" ? "Submit my build" : "Join the nation's first 3D build ranks"}</h1>
      <p className="improve-lead">{me?.status === "Active"
        ? <>Send us photos of your PC. We&apos;ll build it in 3D for you and put it on the ranks.</>
        : <>Send us photos, and we&apos;ll build your PC in 3D. Then get votes and climb the ranks. {fee && !me && feeLine(fee, Date.now())}</>}</p>

      {!ready && <p role="status">Loading…</p>}
      {failed && <p role="alert" className="warn">This page could not load. Refresh it to try again.</p>}
      {ready && !user && <div className="submit-sign"><p><b>Sign in first to become a member.</b></p><AuthPanel /></div>}
      {user && fee && me === null && <Join fee={fee} onJoined={() => getMe(fee).then(setMe).catch(() => setFailed(true))} onFee={() => setFee({ ...fee })} />}
      {user && fee && me && waiting && <PaySlip me={me} fee={fee} />}
      {user && me?.status === "Active" && sent && (
        <div className="sent" role="status">
          <h2>Got it!</h2>
          <p>We&apos;re going to build your PC in 3D. You can follow it in your profile.</p>
          <div className="row-actions"><Link href="/account?tab=ranks" className="btn primary">See it in my profile</Link><button type="button" className="btn" onClick={() => setSent(false)}>Submit another build</button></div>
        </div>
      )}
      {user && me?.status === "Active" && !sent && (
        <form onSubmit={submit}>
          <p className="name-line"><b>{me.name}</b><Verified /><Link href="/account?tab=ranks">My builds and ranks</Link></p>
          <div className="photo-tool">
            <div>
              <label>Name on the ranks (everyone sees this)<input name="name" required maxLength={24} defaultValue={me.name} /></label>
              <label>Your parts, one on each line<textarea name="parts" required maxLength={300} rows={5} placeholder={"Ryzen 5 5600\nRTX 4060\n16 GB memory\nWhite case"} /></label>
              <label>What your PC cost in MVR (optional, everyone sees this)<input name="price" inputMode="numeric" maxLength={9} placeholder="11500" /></label>
              <Picture label="Photo 1: your whole PC, with a paper next to it" help={`Write "${me.name}, ${today()}" on the paper, so we know it's really your PC.`} img={photo} onImg={setPhoto} onError={setMsg} />
              <Picture label="Photo 2: the inside of your PC" help="Through the glass is fine. The clearer it is, the better your 3D PC looks." img={inside} onImg={setInside} onError={setMsg} />
              <p>Only MoboMV sees your photos. We delete them when your build is on the ranks.</p>
            </div>
            <div className="photo-side">
              <div className="example-pc"><LivePc sel={DEFAULT_SEL} alt="An example PC in 3D" /></div>
              <p className="field-help" style={{ marginTop: 8 }}>An example of the 3D we make. Yours is the closest match to your real PC.</p>
            </div>
          </div>
          {msg && <p role="alert" className="warn">{msg}</p>}
          <button type="submit" className="btn primary solid big" disabled={busy}>{busy ? "Sending…" : "Submit my build"}</button>
        </form>
      )}
    </section>
  );
}

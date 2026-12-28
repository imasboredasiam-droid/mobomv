"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { getMyPcs, type Improve } from "@/lib/improve";
import { feeLine, type Fee } from "@/lib/memberFee";
import { getFee, getMe, type Member } from "@/lib/members";
import { mvr } from "@/lib/parts";
import { places, votesText, type Board, type Ranked } from "@/lib/rankBoard";
import { getBoards, getRanked } from "@/lib/rankings";
import { getMyBuildsSent, type Submission } from "@/lib/submissions";
import AccountBuilds from "./AccountBuilds";
import PaySlip from "./PaySlip";
import Verified from "./Verified";

const TABS = [["member", "Membership"], ["ranks", "My builds and ranks"], ["upgrades", "PC upgrades"], ["saved", "Saved builds"], ["orders", "Orders"]] as const;
type Tab = (typeof TABS)[number][0];
const day = (d?: { toDate(): Date }) => d?.toDate().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) ?? "";
const STEPS = ["Sent", "Being built in 3D", "On the ranks"], STEP = { Waiting: 0, Building: 1, Allowed: 2, Refused: -1 };

function Build({ s, pcs, boards }: { s: Submission; pcs: Ranked[] | null; boards: Board[] }) {
  const pc = pcs?.find((p) => p.id === s.id), at = STEP[s.status], my = pc ? places(pc.id, boards, pcs!) : [];
  return (
    <article className="subcard my-build">
      <div>
        <h3>{s.name}</h3>
        <p className="fine">Sent on {day(s.createdAt)}</p>
        {s.status === "Refused" ? <p className="warn"><b>Not accepted.</b> {s.why || "Message MoboMV to find out why."} You can send it again.</p>
          : s.status === "Allowed" && pcs && !pc ? <p>This PC is not on the ranks any more.</p>
          : <ol className="track three">{STEPS.map((t, i) => <li key={t} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{t}</li>)}</ol>}
        {pc && <p className="rank-tags">{my.map((x) => <span key={x.id} className={x.place === 1 ? "first" : ""}>#{x.place} {x.name}</span>)}<b>{votesText(pc.votes)}</b></p>}
        {pc && <Link href={`/rankings?pc=${encodeURIComponent(pc.id)}`} className="btn">See it in 3D</Link>}
      </div>
      {pc && <img src={pc.img} alt={`${s.name} in 3D`} width={800} height={600} />}
    </article>
  );
}

/** The menu for signed-in people: membership, builds and ranks, upgrades, saved builds and orders. */
export default function Profile({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab | null>(null);
  const [fee, setFee] = useState<Fee | null>(null), [me, setMe] = useState<Member | null | undefined>(undefined);
  const [sent, setSent] = useState<Submission[] | null>(null), [ups, setUps] = useState<Improve[] | null>(null);
  const [pcs, setPcs] = useState<Ranked[] | null>(null), [boards, setBoards] = useState<Board[]>([]);
  const [failed, setFailed] = useState(false);
  const oops = () => setFailed(true);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (TABS.some(([id]) => id === wanted)) setTab(wanted as Tab);
    getFee().then(async (f) => { setFee(f); const m = await getMe(f); setMe(m); setTab((t) => t ?? (m?.status === "Active" ? "ranks" : "member")); }).catch(() => { oops(); setTab((t) => t ?? "saved"); });
    getMyBuildsSent().then((list) => {
      setSent(list);
      if (list.some((s) => s.status === "Allowed")) Promise.all([getRanked(), getBoards()]).then(([r, b]) => { setBoards(b); setPcs(r); }).catch(oops);
    }).catch(oops);
    getMyPcs().then(setUps).catch(oops);
  }, []);
  function open(next: Tab) { setTab(next); window.history.replaceState(null, "", `/account?tab=${next}`); }
  const count = { member: 0, ranks: sent?.length ?? 0, upgrades: ups?.length ?? 0, saved: 0, orders: 0 };

  return (
    <>
      <div className="profile-top">
        <span className="profile-pic" aria-hidden="true">{(me?.name || user.email || "?")[0].toUpperCase()}</span>
        <div>
          <h1>{me?.name || "Your profile"}{me?.status === "Active" && <Verified />}</h1>
          <p>{me?.status === "Active" ? <b>Verified member</b> : me?.status === "Waiting" ? <b>Waiting for your payment</b> : null}{me && <br />}{user.email}</p>
        </div>
      </div>
      <nav className="tabs" aria-label="Your profile">
        {TABS.map(([id, name]) => <button key={id} type="button" className="btn" aria-pressed={tab === id} onClick={() => open(id)}>{name}{count[id] > 0 && ` (${count[id]})`}</button>)}
      </nav>
      {failed && <p role="alert" className="warn">Some of your profile could not load. Refresh the page to try again.</p>}

      {tab === "member" && fee && (
        me === undefined ? !failed && <p role="status">Loading…</p>
        : me === null ? <div className="subcard"><h2>You&apos;re not a member yet</h2><p>Members get their PC built in 3D, a check mark next to their name and a place on the ranks. {feeLine(fee, Date.now())}</p><Link href="/rankings/submit" className="btn primary solid big">Become a member</Link></div>
        : me.status === "Waiting" ? <PaySlip me={me} fee={fee} />
        : <div className="subcard"><h2>You&apos;re a verified member <Verified /></h2><p>Member since {day(me.createdAt)}. {me.fee ? `You paid ${mvr(me.fee)}, once and for good.` : "You joined for free, and you stay a member for good."}</p><Link href="/rankings/submit" className="btn primary solid big">Submit my build</Link></div>
      )}
      {tab === "ranks" && (
        <>
          {!sent && !failed && <p role="status">Loading…</p>}
          {sent?.length === 0 && <p>You haven&apos;t submitted a build yet.</p>}
          {sent?.map((s) => <Build key={s.id} s={s} pcs={pcs} boards={boards} />)}
          <Link href="/rankings/submit" className="btn primary">{me?.status === "Active" ? "Submit a build" : "Join the ranks"}</Link>
        </>
      )}
      {tab === "upgrades" && (
        <>
          {!ups && !failed && <p role="status">Loading…</p>}
          {ups?.length === 0 && <p>You haven&apos;t asked for upgrade advice yet.</p>}
          {ups?.map((u) => <div key={u.id} className="subcard"><p><b>{u.use}, budget {mvr(u.budget)}</b>, sent on {day(u.createdAt)}</p><p>{u.status === "Waiting" ? "MoboMV is looking at your PC." : u.status === "Wanted" ? "You said yes. MoboMV will contact you." : <b>Your reply is ready.</b>}</p></div>)}
          <Link href="/improve" className="btn primary">{ups?.some((u) => u.status !== "Waiting") ? "Read my replies" : "Improve my PC"}</Link>
        </>
      )}
      {tab === "saved" && <AccountBuilds section="saved" />}
      {tab === "orders" && <><AccountBuilds section="sent" /><p>Orders from the shop are in <Link href="/shop">Shop, My orders</Link>.</p></>}
    </>
  );
}

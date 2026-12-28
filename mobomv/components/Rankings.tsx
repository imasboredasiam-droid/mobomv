"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { mvr } from "@/lib/parts";
import { board, oneLine, openBoards, places, type Board, type Ranked } from "@/lib/rankBoard";
import { getMyVotes, getRanked, useRankingsOpen, vote } from "@/lib/rankings";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

const votes = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "vote" : "votes"}`;
const points = (n: number) => `${n.toLocaleString("en-US")} points`;
const result = (b: Board, p: Ranked) => (b === "cool" ? votes(p.votes) : b === "fast" ? points(p.score!) : mvr(p.price!));

/** The rankings page. /rankings?pc=... shows one PC in 3D. */
export default function Rankings() {
  const open = useRankingsOpen(), wanted = useSearchParams().get("pc");
  const [user, setUser] = useState<User | null>(null), [admin, setAdmin] = useState(false);
  const [pcs, setPcs] = useState<Ranked[] | null>(null);
  const [mine, setMine] = useState<string[]>([]);
  const [show, setShow] = useState<Board | null>(null);
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState("");

  useEffect(() => { getRanked().then(setPcs).catch(() => { setPcs([]); setMsg("The rankings could not load. Refresh the page to try again."); }); }, []);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      if (!next) { setMine([]); setAdmin(false); return; }
      getMyVotes().then(setMine).catch(() => {});
    });
  }, []);
  useEffect(() => { if (open === false && user) isAdmin(user.uid).then(setAdmin).catch(() => {}); }, [open, user]);
  useEffect(() => { setMsg(""); if (wanted) window.scrollTo({ top: 0 }); }, [wanted]);

  async function press(p: Ranked) {
    if (!user) return setMsg("sign in");
    const yes = !mine.includes(p.id);
    setBusy(p.id); setMsg("");
    try {
      await vote(p.id, yes);
      setMine((m) => (yes ? [...m, p.id] : m.filter((x) => x !== p.id)));
      setPcs((all) => all && all.map((x) => (x.id === p.id ? { ...x, votes: x.votes + (yes ? 1 : -1) } : x)));
    } catch { setMsg("Your vote did not go through. Refresh the page and try again."); }
    finally { setBusy(""); }
  }
  const voteButton = (p: Ranked) => (
    <button type="button" className="btn" aria-pressed={mine.includes(p.id)} aria-label={`Vote for ${p.name}`} disabled={busy === p.id} onClick={() => press(p)}>{mine.includes(p.id) ? "Voted" : "Vote for looks"}</button>
  );
  const note = msg && <p role="alert" className="warn">{msg === "sign in" ? <><Link href="/account">Sign in</Link> to vote. It&apos;s free.</> : msg}</p>;

  if (open === null || !pcs) return <section className="card extra-wide"><p role="status">Loading…</p></section>;
  if (!open && !admin) return (
    <section className="card extra-wide">
      <h1>Maldives PC rankings</h1>
      <p className="improve-lead">The rankings open soon. Send us your PC now to be one of the first on them. It&apos;s free.</p>
      <Link href="/improve" className="btn primary solid big">Add my PC</Link>
    </section>
  );
  const hidden = !open && <p className="warn">Only admins can see this page now. Open it to everyone in <Link href="/admin/rankings">Admin &gt; Rankings</Link>.</p>;

  const one = wanted ? pcs.find((p) => p.id === wanted) : undefined;
  if (wanted) return (
    <div className="rank-one">
      <Link href="/rankings" className="btn">Back to rankings</Link>
      {hidden}
      {!one ? <section className="card extra-wide"><p>That PC is not on the rankings any more.</p></section> : (
        <div className="rank-view">
          <div className="hero-3d frame" role="img" aria-label={`${one.name}'s PC in 3D`}><Scene sel={one.sel} page /></div>
          <section className="card">
            <p className="rank-tags">{places(one.id, pcs).map((x) => <span key={x.name} className={x.place === 1 ? "first" : ""}>#{x.place} {x.name}</span>)}{one.founding && <span>Founding builder</span>}</p>
            <h1>{one.name}</h1>
            <p className="improve-lead">{[one.score !== null && points(one.score), votes(one.votes), one.price !== null && mvr(one.price)].filter(Boolean).join(", ")}</p>
            <ul className="rank-parts">{one.parts.split("\n").filter((l) => l.trim()).map((l, i) => <li key={i}>{l}</li>)}</ul>
            <p className="fine">The 3D shows the closest match to this PC, so it may not look exactly the same.</p>
            <div className="rank-do">
              <Link href={`/builder?rank=${encodeURIComponent(one.id)}`} className="btn primary solid big">Build one like this</Link>
              {voteButton(one)}
            </div>
            {note}
          </section>
        </div>
      )}
    </div>
  );

  const tabs = openBoards(pcs), now = tabs.find((b) => b.id === show) ?? tabs[0], [first, ...rest] = board(now.id, pcs);
  const see = (p: Ranked) => `/rankings?pc=${encodeURIComponent(p.id)}`;
  return (
    <section className="card extra-wide rankings">
      <div className="rank-head">
        <div>
          <h1>Maldives PC rankings</h1>
          <p className="improve-lead">Every PC here belongs to someone in the Maldives. Joining is free.</p>
        </div>
        <Link href="/improve" className="btn primary solid big">Add my PC</Link>
      </div>
      {hidden}
      {tabs.length > 1 && <div className="tabs" role="group" aria-label="Choose a ranking">{tabs.map((b) => <button key={b.id} type="button" className="btn" aria-pressed={b.id === now.id} onClick={() => setShow(b.id)}>{b.name}</button>)}</div>}
      <p>{tabs.length === 1 && <b>{now.name}. </b>}{now.rule}</p>
      {note}
      {!first ? <p><b>No PCs yet. Yours could be the first.</b></p> : (
        <>
          <article className="rank-first">
            <img src={first.img} alt={`${first.name}'s PC`} width={800} height={600} />
            <div>
              <b className="rank-no">#1</b>
              <h2>{first.name}</h2>
              <p>{oneLine(first.parts)}</p>
              <p className="rank-tags"><b>{result(now.id, first)}</b>{first.founding && <span>Founding builder</span>}</p>
              <div className="row-actions"><Link href={see(first)} className="btn primary">View in 3D</Link>{voteButton(first)}</div>
            </div>
          </article>
          <ol className="rank-list" start={2}>
            {rest.map((p, i) => (
              <li key={p.id}>
                <img src={p.img} alt={`${p.name}'s PC`} width={800} height={600} loading="lazy" />
                <b className="rank-no">#{i + 2}</b>
                <div><b>{p.name}</b><span>{oneLine(p.parts)}</span></div>
                <b>{result(now.id, p)}</b>
                <div className="row-actions"><Link href={see(p)} className="btn">View in 3D</Link>{now.id === "cool" && voteButton(p)}</div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

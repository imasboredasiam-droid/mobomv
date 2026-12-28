"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import LivePc from "./LivePc";
import Verified from "./Verified";
import type { Board, Ranked } from "@/lib/rankBoard";
import { getBoards, getRanked, useRankingsOpen } from "@/lib/rankings";

/** Homepage: the three PCs with the most votes. It shows once the rankings are open, have three PCs, and have a category for everyone that goes by votes. */
export default function TopPcs() {
  const open = useRankingsOpen(), [pcs, setPcs] = useState<Ranked[]>([]), [by, setBy] = useState<Board>();
  useEffect(() => { if (open) Promise.all([getRanked(3), getBoards()]).then(([p, b]) => { setPcs(p); setBy(b.find((x) => x.by === "votes" && !x.pick && x.max === null)); }).catch(() => {}); }, [open]);
  if (!open || !by || pcs.length < 3) return null;
  return (
    <section className="top-pcs">
      <div className="rank-head"><div><h2>Top PCs in the Maldives</h2><p className="box-lead">{by.name}, picked by your votes.</p></div><Link href="/rankings" className="btn">See the rankings</Link></div>
      <ol>
        {pcs.map((p, i) => (
          <li key={p.id}><LivePc tap sel={p.sel} img={p.img} alt={`${p.name}'s PC`} /><Link href={`/rankings?pc=${encodeURIComponent(p.id)}`}><b className="rank-no">#{i + 1}</b><b>{p.name}{p.verified && <Verified />}</b></Link></li>
        ))}
      </ol>
    </section>
  );
}

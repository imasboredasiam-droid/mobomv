"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Ranked } from "@/lib/rankBoard";
import { getRanked, useRankingsOpen } from "@/lib/rankings";

/** Homepage: the three PCs with the most votes. It shows once the rankings are open and have three PCs. */
export default function TopPcs() {
  const open = useRankingsOpen(), [pcs, setPcs] = useState<Ranked[]>([]);
  useEffect(() => { if (open) getRanked(3).then(setPcs).catch(() => {}); }, [open]);
  if (!open || pcs.length < 3) return null;
  return (
    <section className="top-pcs">
      <div className="rank-head"><div><h2>Top PCs in the Maldives</h2><p className="box-lead">The coolest looking PCs, picked by your votes.</p></div><Link href="/rankings" className="btn">See the rankings</Link></div>
      <ol>
        {pcs.map((p, i) => (
          <li key={p.id}><Link href={`/rankings?pc=${encodeURIComponent(p.id)}`}><img src={p.img} alt="" width={800} height={600} loading="lazy" /><span><b className="rank-no">#{i + 1}</b><b>{p.name}</b></span></Link></li>
        ))}
      </ol>
    </section>
  );
}

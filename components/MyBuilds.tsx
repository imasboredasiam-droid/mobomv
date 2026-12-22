"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSavedBuilds, type SavedBuild } from "@/lib/builds";
import { CATS, mvr, type Cat } from "@/lib/parts";

export default function MyBuilds() {
  const [builds, setBuilds] = useState<SavedBuild[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getSavedBuilds().then(setBuilds).catch(() => setFailed(true));
  }, []);

  if (failed) return <p role="alert">Could not load your saved builds. Refresh to try again.</p>;
  if (!builds) return <p>Loading your builds…</p>;
  if (!builds.length) return <p>No saved builds yet. <Link href="/builder">Build your first PC</Link>.</p>;

  return (
    <>
      <h2>Your saved builds</h2>
      {builds.map((build) => {
        const rows = (Object.keys(CATS) as Cat[]).map((cat) => ({
          cat,
          part: CATS[cat].o.find((o) => o.id === build.selections[cat]),
        }));
        const now = rows.reduce((sum, row) => sum + (row.part?.p ?? 0), 0);
        return (
          <details key={build.id} style={{ borderTop: "1px solid rgba(163,0,0,.3)", padding: "12px 0" }}>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>{build.name}: {mvr(now)}</summary>
            {now !== build.totalMvr && <p className="fine">Total when saved: {mvr(build.totalMvr)}</p>}
            <ul style={{ listStyle: "none", padding: 0 }}>
              {rows.map(({ cat, part }) => (
                <li key={cat} style={{ marginTop: 12 }}>
                  <small>{CATS[cat].t}</small>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <b>{part?.n ?? "No longer listed"}</b>
                    <span className="mono">{part ? mvr(part.p) : ""}</span>
                  </div>
                  {part && (part.shop
                    ? <a href={part.shop.url} target="_blank" rel="noopener noreferrer">Buy at {part.shop.name}</a>
                    : <small>Shop coming soon</small>)}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </>
  );
}

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { daysLeft, feeLine, type Fee } from "@/lib/memberFee";
import { getFee, getMe } from "@/lib/members";

/** Homepage: "Join the nation's first 3D build ranks". */
export default function JoinBanner() {
  const [fee, setFee] = useState<Fee | null>(null), [member, setMember] = useState(false);
  useEffect(() => {
    let stop: (() => void) | undefined, here = true;
    getFee().then((f) => {
      if (!here) return;
      setFee(f);
      if (auth) stop = onAuthStateChanged(auth, (user) => { if (!user) return setMember(false); getMe(f).then((m) => setMember(!!m)).catch(() => {}); });
    }).catch(() => {});
    return () => { here = false; stop?.(); };
  }, []);
  const left = fee && !member && daysLeft(fee, Date.now());
  return (
    <section className="join-banner">
      <div>
        <h2>Join the nation&apos;s first 3D build ranks</h2>
        <p>{member ? "You're a member. Put your PC on the ranks and get votes." : fee ? feeLine(fee, Date.now()) : "\u00a0"}</p>
      </div>
      <div className="join-do">
        {left && <b className="days">{left}</b>}
        <Link href="/rankings/submit" className="btn big">{member ? "Submit my build" : "Become a member"}</Link>
      </div>
    </section>
  );
}

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { daysLeft, feeLine, type Fee } from "@/lib/memberFee";
import { getFee, getMe, type Member } from "@/lib/members";

/** Homepage: "Join the nation's first 3D build ranks". */
export default function JoinBanner() {
  const [fee, setFee] = useState<Fee | null>(null), [me, setMe] = useState<Member | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined, here = true;
    getFee().then((f) => {
      if (!here) return;
      setFee(f);
      if (auth) stop = onAuthStateChanged(auth, (user) => { if (!user) return setMe(null); getMe(f).then(setMe).catch(() => {}); });
    }).catch(() => {});
    return () => { here = false; stop?.(); };
  }, []);
  const left = fee && !me && daysLeft(fee, Date.now());
  return (
    <section className="join-banner">
      <div>
        <h2>Join the nation&apos;s first 3D build ranks</h2>
        <p>{me?.status === "Active" ? "You're a verified member. Send us photos of your PC, and we'll build it in 3D." : me ? "You're almost in. Finish your payment to become a verified member." : fee ? feeLine(fee, Date.now()) : "\u00a0"}</p>
      </div>
      <div className="join-do">
        {left && <b className="days">{left}</b>}
        <Link href="/rankings/submit" className="btn big">{me?.status === "Active" ? "Submit my build" : me ? "Finish joining" : "Become a member"}</Link>
      </div>
    </section>
  );
}

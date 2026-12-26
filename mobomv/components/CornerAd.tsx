"use client";

import { useEffect, useState } from "react";
import { getAds, type Ad } from "@/lib/ads";

export default function CornerAd() {
  const [ad, setAd] = useState<Ad | null>(null);

  useEffect(() => {
    // Once closed, stay closed until the browser tab is closed.
    try { if (sessionStorage.getItem("cornerAdClosed")) return; } catch {}
    getAds()
      .then((ads) => setAd(ads[Math.floor(Math.random() * ads.length)] ?? null))
      .catch(console.error);
  }, []);

  if (!ad) return null;

  function close() {
    try { sessionStorage.setItem("cornerAdClosed", "1"); } catch {}
    setAd(null);
  }

  return (
    <aside className="corner-ad" aria-label="Shop ad">
      <button type="button" onClick={close} aria-label="Close ad">×</button>
      <a href={ad.url} target="_blank" rel={`noopener noreferrer${ad.sponsored === false ? "" : " sponsored"}`}>
        {ad.image && <img src={ad.image} alt="" referrerPolicy="no-referrer" />}
        <b>{ad.shop}</b>
        <span>{ad.message}</span>
        {ad.sponsored !== false && <small className="ad-tag">Sponsored</small>}
      </a>
    </aside>
  );
}

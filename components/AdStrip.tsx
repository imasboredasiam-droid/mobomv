"use client";

import { useEffect, useState } from "react";
import { getAds, type Ad } from "@/lib/ads";

export default function AdStrip() {
  const [ads, setAds] = useState<Ad[]>([]);
  useEffect(() => {
    getAds().then(setAds).catch(console.error);
  }, []);
  if (!ads.length) return null;

  // Repeat short lists so the strip is always full, then draw two halves for a seamless loop.
  const half = Array.from({ length: Math.ceil(8 / ads.length) }, () => ads).flat();
  return (
    <aside className="ad-strip" aria-label="Sponsored shops">
      <div className="ad-track" style={{ animationDuration: `${half.length * 6}s` }}>
        {[...half, ...half].map((ad, i) => (
          <a key={i} href={ad.url} target="_blank" rel="noopener noreferrer sponsored"
            tabIndex={i < ads.length ? 0 : -1} aria-hidden={i >= ads.length}>
            {ad.image && <img src={ad.image} alt="" />}
            <b>{ad.shop}</b> {ad.message}
          </a>
        ))}
      </div>
    </aside>
  );
}

"use client";

import { useEffect, useState } from "react";
import { getAds, type Ad } from "@/lib/ads";

export default function AdStrip() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    getAds().then(setAds).catch(console.error);
  }, []);

  useEffect(() => {
    if (paused || ads.length < 2) return;
    const timer = setInterval(() => setIndex((i) => i + 1), 5000);
    return () => clearInterval(timer);
  }, [paused, ads.length]);

  if (!ads.length) return null;
  const ad = ads[index % ads.length];
  return (
    <aside className="ad-strip" aria-label="Shop ads"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <a key={ad.id} className="ad-slide" href={ad.url} target="_blank"
        rel={`noopener noreferrer${ad.sponsored === false ? "" : " sponsored"}`}>
        {ad.sponsored !== false && <small className="ad-tag">Sponsored</small>}
        {ad.image && <img src={ad.image} alt="" referrerPolicy="no-referrer" />}
        <span><b>{ad.shop}</b> {ad.message}</span>
      </a>
    </aside>
  );
}

"use client";

import { useEffect, useState } from "react";
import { getAds, type Ad } from "@/lib/ads";

export default function ShopCards() {
  const [ads, setAds] = useState<Ad[]>([]);
  useEffect(() => {
    getAds().then(setAds).catch(console.error);
  }, []);
  if (!ads.length) return null;

  return (
    <section className="band">
      <h2>Shops we work with</h2>
      <ul className="shop-cards">
        {ads.map((ad) => (
          <li key={ad.id}>
            <a href={ad.url} target="_blank"
              rel={`noopener noreferrer${ad.sponsored === false ? "" : " sponsored"}`}>
              {ad.image && <img src={ad.image} alt="" referrerPolicy="no-referrer" />}
              <b>{ad.shop}</b>
              <span>{ad.message}</span>
              {ad.sponsored !== false && <small className="ad-tag">Sponsored</small>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

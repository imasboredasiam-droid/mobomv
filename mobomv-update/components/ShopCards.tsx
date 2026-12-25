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
        {[...new Map(ads.map((ad) => [ad.shop.toLowerCase(), ad])).values()].map((ad) => (
          <li key={ad.id}>
            <a href={ad.url} target="_blank"
              rel={`noopener noreferrer${ad.sponsored === false ? "" : " sponsored"}`}>
              {ad.logo && <img src={ad.logo} alt="" referrerPolicy="no-referrer" />}
              <b>{ad.shop}</b>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

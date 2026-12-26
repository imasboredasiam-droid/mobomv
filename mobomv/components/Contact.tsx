"use client";

import { useEffect, useState } from "react";
import { getContact, type Contact as Links } from "@/lib/slides";
import { ChatIcon, InstagramIcon, PhoneIcon } from "./Icons";

// Phone numbers: keep the digits; a 7-digit Maldives number gets +960 in front.
const phone = (n: string) => { const d = n.replace(/\D/g, ""); return d.length === 7 ? "960" + d : d; };
const insta = (u: string) => u.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");

export default function Contact() {
  const [c, setC] = useState<Links | null>(null);
  useEffect(() => { getContact().then(setC).catch(() => setC(null)); }, []);
  if (!c || (!c.instagram && !c.whatsapp && !c.viber)) return null;
  return (
    <section className="contact" id="contact">
      <h2>Contact us</h2>
      <p className="box-lead">Questions about a build, a part or listing your shop? Message us. We usually reply the same day.</p>
      <div className="contact-links">
        {c.instagram && <a className="btn big" href={`https://instagram.com/${insta(c.instagram)}`} target="_blank" rel="noopener noreferrer"><InstagramIcon /> Instagram @{insta(c.instagram)}</a>}
        {c.whatsapp && <a className="btn big" href={`https://wa.me/${phone(c.whatsapp)}`} target="_blank" rel="noopener noreferrer"><ChatIcon /> WhatsApp</a>}
        {c.viber && <a className="btn big" href={`viber://chat?number=%2B${phone(c.viber)}`}><PhoneIcon /> Viber</a>}
      </div>
    </section>
  );
}

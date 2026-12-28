"use client";
import { useState } from "react";
import { ChatIcon, PhoneIcon } from "./Icons";

/** The official WhatsApp or Viber logo. Put the files you download from their brand pages in public/logos,
 *  as whatsapp.svg and viber.svg (or .png). Until they are there, a plain icon shows. */
export default function AppIcon({ app }: { app: "whatsapp" | "viber" }) {
  const [tries, setTries] = useState(0), ext = ["svg", "png"][tries];
  if (!ext) return app === "whatsapp" ? <ChatIcon /> : <PhoneIcon />;
  return <img key={ext} className="app-icon" src={`/logos/${app}.${ext}`} alt="" width={26} height={26} onError={() => setTries(tries + 1)} />;
}

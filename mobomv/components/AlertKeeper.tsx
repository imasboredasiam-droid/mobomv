"use client";
import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { sendLeftAlerts } from "@/lib/notify";

/** On every page: sends the Telegram alerts that did not go out before. It shows nothing. */
export default function AlertKeeper() {
  useEffect(() => (auth ? onAuthStateChanged(auth, (user) => { if (user) sendLeftAlerts(); }) : undefined), []);
  return null;
}

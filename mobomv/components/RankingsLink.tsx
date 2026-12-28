"use client";
import Link from "next/link";
import { useRankingsOpen } from "@/lib/rankings";

/** Menu: "Rankings" while they are open in Admin. Until then "For shops" keeps its place. */
export default function RankingsLink({ place }: { place: "menu" | "footer" }) {
  const on = useRankingsOpen();
  if (place === "footer") return on ? <li><Link href="/rankings">Rankings</Link></li> : null;
  return on ? <Link href="/rankings">Rankings</Link> : <Link href="/#shops" className="wide-only roomy">For shops</Link>;
}

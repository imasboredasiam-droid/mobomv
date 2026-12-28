import type { Metadata } from "next";
import { Suspense } from "react";
import Rankings from "@/components/Rankings";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Maldives PC rankings | MoboMV",
  description: "The fastest, coolest looking and best budget PCs in the Maldives. See them in 3D and vote.",
};

export default function RankingsPage() {
  return (
    <div>
      <SiteHeader />
      <main><Suspense fallback={<section className="card extra-wide"><p role="status">Loading…</p></section>}><Rankings /></Suspense></main>
      <SiteFooter />
    </div>
  );
}

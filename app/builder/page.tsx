import type { Metadata } from "next";
import Builder from "@/components/Builder";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Builder | MoboMV" };

export default function BuilderPage() {
  return (
    <div className="dark-page">
      <SiteHeader />
      <main><Builder /></main>
    </div>
  );
}

import type { Metadata } from "next";
import ImprovePanel from "@/components/ImprovePanel";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Improve my PC | MoboMV",
  description: "Send your PC specs and get free advice on what to upgrade first. Made in the Maldives.",
};

export default function ImprovePage() {
  return (
    <div>
      <SiteHeader />
      <main><ImprovePanel /></main>
      <SiteFooter />
    </div>
  );
}

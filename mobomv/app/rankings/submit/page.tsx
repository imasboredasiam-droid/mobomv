import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import SubmitBuild from "@/components/SubmitBuild";

export const metadata: Metadata = {
  title: "Submit my build | MoboMV",
  description: "Put your PC on the Maldives PC rankings and see it in 3D.",
};

export default function SubmitPage() {
  return (
    <div>
      <SiteHeader />
      <main><SubmitBuild /></main>
      <SiteFooter />
    </div>
  );
}

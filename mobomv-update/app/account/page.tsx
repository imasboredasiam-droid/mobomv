import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import AuthPanel from "@/components/AuthPanel";

export const metadata: Metadata = { title: "Account | MoboMV" };

export default function AccountPage() {
  return (
    <div>
      <SiteHeader />
      <main><AuthPanel /></main>
    </div>
  );
}

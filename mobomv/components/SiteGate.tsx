import { comingSoon } from "@/lib/comingSoon";
import ComingSoon from "./ComingSoon";

/** Put this around any page that should close while "Coming soon" is on. Admin and Account stay open, so you can sign in. */
export default async function SiteGate({ children }: { children: React.ReactNode }) {
  return (await comingSoon()) ? <ComingSoon /> : children;
}

import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { UserIcon } from "./Icons";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" aria-label="MoboMV home"><Logo /></Link>
      <div className="header-end">
      <nav aria-label="Main">
        <Link href="/" className="phone-only">Home</Link>
        <Link href="/#checks" className="wide-only">What it does</Link>
        <Link href="/#builds" className="wide-only">Ready builds</Link>
        <Link href="/#shops" className="wide-only">For shops</Link>
        <Link href="/shop" className="shop-link">Shop</Link>
        <Link href="/shop?tab=sell">Sell</Link>
        <Link href="/account" className="wide-only">Account</Link>
        <Link href="/builder" className="btn primary"><span className="wide-only">Open the builder</span><span className="phone-only">Builder</span></Link>
      </nav>
      <Link href="/account" className="account-icon btn" aria-label="Account"><UserIcon /></Link>
      <ThemeToggle />
      </div>
    </header>
  );
}

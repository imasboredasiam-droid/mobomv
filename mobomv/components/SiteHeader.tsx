import Link from "next/link";
import Logo from "./Logo";
import RankingsLink from "./RankingsLink";
import ThemeToggle from "./ThemeToggle";
import { UserIcon } from "./Icons";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" aria-label="MoboMV home"><Logo /></Link>
      <div className="header-end">
      <nav aria-label="Main">
        <Link href="/improve" className="btn solid"><span className="wide-only">Improve my PC</span><span className="phone-only">Improve</span></Link>
        <Link href="/#builds" className="wide-only roomy">Ready builds</Link>
        <RankingsLink place="menu" />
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

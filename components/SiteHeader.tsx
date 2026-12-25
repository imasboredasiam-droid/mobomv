import Link from "next/link";
import Logo from "./Logo";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" aria-label="MoboMV home"><Logo /></Link>
      <nav aria-label="Main">
        <Link href="/#checks">What it checks</Link>
        <Link href="/#parts">Parts</Link>
        <Link href="/#shops">For shops</Link>
        <Link href="/shop" className="shop-link">Shop</Link>
        <Link href="/account">Account</Link>
        <Link href="/builder" className="btn">Open the builder</Link>
      </nav>
    </header>
  );
}

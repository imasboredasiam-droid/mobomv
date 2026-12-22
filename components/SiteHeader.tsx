import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" aria-label="MoboMV home"><Logo /></Link>
      <nav aria-label="Main">
        <Link href="/#checks">What it checks</Link>
        <Link href="/#parts">Parts</Link>
        <Link href="/#shops">For shops</Link>
        <ThemeToggle />
        <Link href="/builder" className="btn">Open the builder</Link>
      </nav>
    </header>
  );
}

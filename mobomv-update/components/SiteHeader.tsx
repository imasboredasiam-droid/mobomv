import Link from "next/link";
import Logo from "./Logo";

export default function SiteHeader({ onDark = false }: { onDark?: boolean }) {
  return (
    <header className={"site-header" + (onDark ? " on-dark" : "")}>
      <Link href="/" aria-label="MoboMV home"><Logo /></Link>
      <nav aria-label="Main">
        <Link href="/#checks">What it checks</Link>
        <Link href="/#parts">Parts</Link>
        <Link href="/#shops">For shops</Link>
        <Link href="/builder" className="btn">Open the builder</Link>
      </nav>
    </header>
  );
}

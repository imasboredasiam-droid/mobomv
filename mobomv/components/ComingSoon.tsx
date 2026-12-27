import HeroPreview from "./HeroPreview";
import Logo from "./Logo";
import { STORY } from "./SiteFooter";

// The whole site while "Coming soon" is on in Admin: the words and the MoboMV PC, no menu and no buttons.
export default function ComingSoon() {
  return (
    <main className="soon">
      <Logo />
      <div className="soon-in">
        <div>
          <h1>Coming <span>soon</span></h1>
          <p>{STORY}</p>
        </div>
        <div className="hero-3d" aria-hidden="true"><HeroPreview /></div>
      </div>
    </main>
  );
}

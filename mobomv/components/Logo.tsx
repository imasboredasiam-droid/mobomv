// MoboMV badge: the Thaana letters from the logo on a black rounded square.
// Drawn as shapes (not a picture) so it stays sharp at every size.
export function LogoMark({ size = 52 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="289 173 1355 1355" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="289" y="173" width="1355" height="1355" rx="270" fill="#0b0b0b" />
      <g>
        <rect x="397" y="436" width="606" height="74" fill="#e20613" />
        <rect x="397" y="436" width="74" height="172" fill="#e20613" />
        <rect x="929" y="436" width="74" height="172" fill="#e20613" />
        <rect x="1077" y="436" width="458" height="74" fill="#ffffff" />
        <rect x="1077" y="436" width="74" height="172" fill="#ffffff" />
        <rect x="1461" y="436" width="74" height="172" fill="#ffffff" />
        <rect x="397" y="658" width="606" height="74" fill="#ffffff" />
        <rect x="397" y="1190" width="606" height="74" fill="#ffffff" />
        <rect x="397" y="658" width="74" height="606" fill="#ffffff" />
        <rect x="929" y="658" width="74" height="606" fill="#ffffff" />
        <rect x="663" y="732" width="74" height="421" fill="#ffffff" />
        <rect x="514" y="770" width="25" height="383" fill="#e20613" />
        <rect x="1077" y="658" width="458" height="74" fill="#e20613" />
        <rect x="1461" y="658" width="74" height="606" fill="#e20613" />
      </g>
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo" aria-label="MoboMV">
      <LogoMark />
      <span className="logo-word">MoboMV</span>
    </span>
  );
}

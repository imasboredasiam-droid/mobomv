// MoboMV badge: the Thaana letters on a black rounded square.
// Meemu white with a red fili, baa red with a white fili.
export function LogoMark({ size = 52 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22" fill="#0b0b0b" />
      <svg x="10" y="10" width="80" height="80" viewBox="200 245 680 480">
        <g fill="none" strokeWidth="31" strokeLinecap="round" strokeLinejoin="round">
          <path d="M303 330V284H597V320" stroke="#e8102a" />
          <path d="M638 323V283H838V313" stroke="#fff" />
          <path d="M315 367H636V630H241M330 367V697M473 401V605" stroke="#fff" />
          <path d="M680 361H823V650" stroke="#e8102a" />
        </g>
      </svg>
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

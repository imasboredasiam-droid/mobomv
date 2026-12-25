// Mark: an atoll (ring of islands) around a chip. The chip is sky blue.
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray="22 7 14 6 18 8 16 7" />
      <rect x="15" y="15" width="18" height="18" rx="3.5" fill="#0099FF" />
      <path d="M18.5 28V21l5.5 5 5.5-5v7" fill="none" stroke="#03203D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo" aria-label="MoboMV">
      <img src="/chip.svg" alt="" width={80} height={80} />
      <span className="logo-word">MoboMV</span>
    </span>
  );
}

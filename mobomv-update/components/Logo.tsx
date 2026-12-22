// Mark: an atoll (ring of islands) around a chip. Wordmark beside it.
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="22 7 14 6 18 8 16 7" />
      <rect x="15" y="15" width="18" height="18" rx="4" fill="var(--lagoon)" />
      <path d="M15 25.5h4.5M28.5 25.5H33M24 15v4M24 29v4" stroke="var(--deep)" strokeWidth="2" strokeLinecap="round" />
      <path d="M18.5 28V21l5.5 5 5.5-5v7" fill="none" stroke="var(--deep)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo" aria-label="MoboMV">
      <LogoMark />
      <span className="logo-word">Mobo<b>MV</b></span>
    </span>
  );
}

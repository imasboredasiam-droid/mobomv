/** The check mark next to a verified member's username. */
export default function Verified() {
  return (
    <svg className="verified" width="20" height="20" viewBox="0 0 20 20" role="img" aria-label="Verified member">
      <title>Verified member</title>
      <circle cx="10" cy="10" r="9.5" fill="#c8102e" /><path d="M5.8 10.4l2.8 2.8 5.6-6" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

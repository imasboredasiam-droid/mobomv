"use client";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { setComingSoon } from "@/lib/comingSoonAction";
import { getComingSoon } from "@/lib/slides";

/** Admin: turns the whole site into the Coming soon page, and back. */
export default function ComingSoonSwitch() {
  const [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  useEffect(() => { getComingSoon().then(setOn).catch(() => setNote("Could not load the switch. Refresh this page.")); }, []);
  async function flip() {
    setBusy(true); setNote("");
    try {
      const token = await auth?.currentUser?.getIdToken();
      if (!token || !(await setComingSoon(token, !on))) throw new Error();
      setOn(!on);
    } catch { setNote("That did not work. Refresh this page and try again."); }
    finally { setBusy(false); }
  }
  return (
    <div className="subcard">
      <h2>Coming soon page</h2>
      <p>Hides the whole site behind one page with &ldquo;Coming soon&rdquo; and the 3D PC. Only Admin and Account stay open.</p>
      <button type="button" role="switch" className="switch" aria-checked={!!on} aria-label="Coming soon page" disabled={busy || on === null} onClick={flip}>
        <i aria-hidden="true" />{busy ? "Working…" : on === null ? "Loading…" : on ? "On" : "Off"}
      </button>
      <p role="status">
        {note || (on === null ? "" : on ? "Visitors see the Coming soon page." : "Visitors see the full site.")}{" "}
        {on !== null && <a href="/" target="_blank" rel="noopener">Open the homepage</a>}
      </p>
    </div>
  );
}

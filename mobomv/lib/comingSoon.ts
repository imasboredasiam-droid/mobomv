// The "Coming soon" switch in Admin. While it is on, every page people can visit shows components/ComingSoon.tsx.
// It is saved in the slides collection (everyone reads, admins write), so the database rules stay the same.
export const SWITCH_ID = "site-mode";
export const SWITCH_URL = `https://firestore.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/databases/(default)/documents/slides/${SWITCH_ID}`;

/** Read on the server, before the page is sent, so visitors never see the full site flash by first. */
export async function comingSoon(): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return false;
  try {
    const got = await fetch(SWITCH_URL, { next: { revalidate: 300 } });
    if (got.status === 404) return false; // never switched on yet
    if (!got.ok) throw new Error(`The Coming soon switch could not be read (${got.status}).`);
    return (await got.json()).fields?.comingSoon?.booleanValue === true;
  } catch (error) {
    // On the live site an error keeps the page as it was, so a hiccup never opens or closes the site.
    if (process.env.NEXT_PHASE === "phase-production-build") return false;
    throw error;
  }
}

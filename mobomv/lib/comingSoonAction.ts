"use server";

import { revalidatePath } from "next/cache";
import { SWITCH_URL } from "@/lib/comingSoon";

/** Saves the switch with the admin's own sign-in (the database refuses anyone else), then renews every page. */
export async function setComingSoon(token: string, on: boolean): Promise<boolean> {
  if (typeof token !== "string" || !/^[\w.-]+$/.test(token) || typeof on !== "boolean") return false;
  const saved = await fetch(`${SWITCH_URL}?updateMask.fieldPaths=comingSoon`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ fields: { comingSoon: { booleanValue: on } } }),
    cache: "no-store",
  });
  if (!saved.ok) return false;
  revalidatePath("/", "layout");
  return true;
}

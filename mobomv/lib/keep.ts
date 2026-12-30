import { toSel, type Sel } from "@/lib/parts";

// Keeps the PC someone is building while they sign in, so they come back to the same one.
// It stays in their own browser, and is gone when they close the tab.
const KEY = "mobomv-build";
export const SIGN_IN = "/account?next=builder";
export function keepBuild(sel: Sel) { try { sessionStorage.setItem(KEY, JSON.stringify(sel)); } catch {} }
export function keptBuild(): Sel | null {
  try { const saved = sessionStorage.getItem(KEY); return saved ? toSel(JSON.parse(saved)) : null; } catch { return null; }
}

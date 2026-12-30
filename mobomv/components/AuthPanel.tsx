"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import { saveUserProfile } from "@/lib/users";
import Profile from "@/components/Profile";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-email": "Enter your email address first.",
  "auth/email-already-in-use": "That email already has an account. Try signing in.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/password-does-not-meet-requirements": "Choose a stronger password.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network problem. Check your connection and try again.",
  "auth/user-disabled": "This account has been disabled.",
  // Fix: Firebase console > Authentication > Settings > Authorized domains > add the site's address.
  "auth/unauthorized-domain": "Google sign-in is not switched on for this web address yet. Use your email instead, or tell MoboMV.",
};

function friendly(err: unknown) {
  const code = (err as { code?: string })?.code ?? "";
  if (!MESSAGES[code]) console.error("Sign-in problem:", code || err); // so the real reason can be found
  return MESSAGES[code] ?? "Something went wrong. Please try again.";
}

export default function AuthPanel() {
  const [user, setUser] = useState<User | null>(null);
  // Stays false until Firebase has checked whether someone is already signed in.
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter(), [back, setBack] = useState(false); // back = they were building a PC (lib/keep.ts)
  useEffect(() => setBack(new URLSearchParams(window.location.search).get("next") === "builder"), []);
  useEffect(() => { if (user && back) router.replace("/builder?back=1"); }, [user, back, router]);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setReady(true);
      // A failed profile write must not block signing in.
      if (next) saveUserProfile(next).then(() => {
        const made = Date.parse(next.metadata.creationTime ?? ""), key = `mobomv-new-${next.uid}`;
        if (Date.now() - made > 10 * 60 * 1000 || sessionStorage.getItem(key)) return; // only a brand new account, and only once
        sessionStorage.setItem(key, "1");
        notify("account", next.uid);
      }).catch(console.error);
    });
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setPassword("");
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (!auth) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError(code === "auth/popup-blocked" ? "Allow pop-ups for this site, then try again." : friendly(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!auth) return;
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError(MESSAGES["auth/missing-email"]);
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice("If that email has an account, a reset link is on its way. Check spam too.");
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  }


  if (!firebaseConfigured) {
    return <section className="card" style={{ maxWidth: 460 }}><h1>Account setup</h1><p>Firebase connection details still need to be added to the Vercel environment variables.</p></section>;
  }

  if (!ready) return <section className="card" style={{ maxWidth: 460 }}><p role="status">Loading your account…</p></section>;

  if (user && back) return <section className="card" style={{ maxWidth: 460 }}><p role="status">Taking you back to your build…</p></section>;

  if (user) {
    return (
      <section className="card acc-card">
        <Profile key={user.uid} user={user} />
        <p className="fine">MoboMV staff can see your builds and orders.{user.metadata.creationTime && ` You made this account on ${new Date(user.metadata.creationTime).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`}</p>
        <button className="btn" type="button" onClick={() => signOut(auth!)}>Sign out</button>
      </section>
    );
  }

  return (
    <section className="card" style={{ maxWidth: 460 }}>
      <h1>{mode === "signup" ? "Create your account" : "Sign in to MoboMV"}</h1>
      <p>Save your PC builds and come back to them later.</p>
      <form onSubmit={submit}>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: "var(--red)" }}>{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%" }}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
      </form>
      <p><button className="btn" type="button" onClick={signInWithGoogle} disabled={busy} style={{ width: "100%" }}>Continue with Google</button></p>
      {mode === "signin" && (
        <p><button type="button" onClick={resetPassword} disabled={busy} className="link-btn">Forgot password?</button></p>
      )}
      <p style={{ marginTop: 18 }}>
        {mode === "signup" ? "Already have an account?" : "New to MoboMV?"}{" "}
        <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); setNotice(""); }} className="link-btn">
          {mode === "signup" ? "Sign in" : "Create an account"}
        </button>
      </p>
    </section>
  );
}

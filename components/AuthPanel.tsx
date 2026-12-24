"use client";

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
import { saveUserProfile } from "@/lib/users";
import AccountBuilds from "@/components/AccountBuilds";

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
};

function friendly(err: unknown) {
  const code = (err as { code?: string })?.code ?? "";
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

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setReady(true);
      // A failed profile write must not block signing in.
      if (next) saveUserProfile(next).catch(console.error);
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

  const shell: React.CSSProperties = {
    maxWidth: 440, margin: "40px auto", padding: 24, border: "1px solid #e5d5d5",
    borderRadius: 12, background: "#fff", color: "#201919",
  };
  const field: React.CSSProperties = {
    display: "block", width: "100%", boxSizing: "border-box", padding: "12px 14px",
    marginTop: 7, marginBottom: 16, border: "1px solid #cdbbbb", borderRadius: 7,
    font: "inherit",
  };

  if (!firebaseConfigured) {
    return <section style={shell}><h1>Account setup</h1><p>Firebase connection details still need to be added to the Vercel environment variables.</p></section>;
  }

  if (!ready) return <section style={shell}><p role="status">Loading your account…</p></section>;

  if (user) {
    return (
      <section className="acc-card">
        <h1>Your MoboMV account</h1>
        <p>Signed in as <strong>{user.email}</strong></p>
        {user.metadata.creationTime && <p>Member since {new Date(user.metadata.creationTime).toLocaleDateString()}</p>}
        <p><small>MoboMV staff can see your saved builds and orders.</small></p>
        <AccountBuilds key={user.uid} />
        <button className="btn" type="button" onClick={() => signOut(auth!)}>Sign out</button>
      </section>
    );
  }

  return (
    <section style={shell}>
      <h1>{mode === "signup" ? "Create your account" : "Sign in to MoboMV"}</h1>
      <p>Save your PC builds and come back to them later.</p>
      <form onSubmit={submit}>
        <label>Email<input style={field} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input style={field} type="password" minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
      </form>
      <p><button className="btn" type="button" onClick={signInWithGoogle} disabled={busy} style={{ width: "100%" }}>Continue with Google</button></p>
      {mode === "signin" && (
        <p><button type="button" onClick={resetPassword} disabled={busy} style={{ border: 0, background: "none", padding: 0, color: "#a52626", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>Forgot password?</button></p>
      )}
      <p style={{ marginTop: 18 }}>
        {mode === "signup" ? "Already have an account?" : "New to MoboMV?"}{" "}
        <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); setNotice(""); }} style={{ border: 0, background: "none", color: "#a52626", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
          {mode === "signup" ? "Sign in" : "Create an account"}
        </button>
      </p>
    </section>
  );
}

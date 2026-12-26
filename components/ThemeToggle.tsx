"use client";
import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "./Icons";

// Light is the default. The choice is remembered on this device.
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.getAttribute("data-theme") === "dark"); }, []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("mobomv-theme", next); } catch {}
    setDark(!dark);
  };
  return (
    <button type="button" className="theme-btn" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

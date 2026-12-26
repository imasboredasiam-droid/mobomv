"use client";

import { useEffect, useState } from "react";
import { getSlides, type Slide } from "@/lib/slides";

const FALLBACK: Slide = {
  id: "default",
  title: "Pick the parts. See the PC. Know it fits.",
  text: "MoboMV is a PC builder made in the Maldives. Choose a processor, graphics card and case, watch your build appear in 3D, and get a warning before you buy parts that do not work together.",
  seconds: 6,
};

export default function HeroText() {
  const [slides, setSlides] = useState<Slide[]>([FALLBACK]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    getSlides().then((list) => { if (list.length) setSlides(list); }).catch(console.error);
  }, []);

  const active = index % slides.length;
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = setTimeout(() => setIndex(active + 1), (slides[active].seconds || 6) * 1000);
    return () => clearTimeout(timer);
  }, [paused, slides, active]);

  // All messages share one grid cell, so the box keeps the same height as they fade.
  return (
    <div className="hero-slides" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {slides.map((slide, i) => (
        <div key={slide.id} className={i === active ? "on" : ""} aria-hidden={i !== active}>
          {i === 0 ? <h1>{slide.title}</h1> : <h2>{slide.title}</h2>}
          <p>{slide.text}</p>
        </div>
      ))}
    </div>
  );
}

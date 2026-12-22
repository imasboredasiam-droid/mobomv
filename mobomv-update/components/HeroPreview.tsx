"use client";
import dynamic from "next/dynamic";
import { DEFAULT_SEL } from "@/lib/parts";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => null });
export default function HeroPreview() {
  return <Scene sel={DEFAULT_SEL} />;
}

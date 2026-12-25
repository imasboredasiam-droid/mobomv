"use client";
import dynamic from "next/dynamic";
import { DEFAULT_SEL } from "@/lib/parts";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });
export default function HeroPreview() {
  return <Scene sel={DEFAULT_SEL} />;
}

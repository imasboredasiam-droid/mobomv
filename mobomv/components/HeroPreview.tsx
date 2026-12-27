"use client";
import dynamic from "next/dynamic";
import { DEFAULT_SEL } from "@/lib/parts";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });
const NO_PHOTOS = {}; // the homepage always shows the MoboMV PC itself
export default function HeroPreview() {
  return <Scene sel={DEFAULT_SEL} photos={NO_PHOTOS} zoom={false} />;
}

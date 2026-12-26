"use client";

import { useEffect, useState } from "react";
import { getChecksIntro } from "@/lib/slides";

// Text written in Admin → Homepage messages, shown under "What it checks for you".
export default function ChecksIntro() {
  const [text, setText] = useState("");
  useEffect(() => { getChecksIntro().then(setText).catch(() => {}); }, []);
  return text ? <p className="checks-intro">{text}</p> : null;
}

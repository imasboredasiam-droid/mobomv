import type { Metadata, Viewport } from "next";
import "./globals.css";
import AdStrip from "@/components/AdStrip";
import AlertKeeper from "@/components/AlertKeeper";

export const metadata: Metadata = {
  title: "MoboMV | The Motherboard of the Maldives",
  description: "Pick PC parts, see your build in 3D and check that it all fits. Made in the Maldives.",
};
export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets light or dark before the page paints, so it doesn't flash. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("mobomv-theme")==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}` }} />
      </head>
      <body>
        <AlertKeeper />
        <AdStrip />
        {children}
      </body>
    </html>
  );
}

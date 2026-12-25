import type { Metadata, Viewport } from "next";
import "./globals.css";
import AdStrip from "@/components/AdStrip";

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
    <html lang="en">
      <body>
        <AdStrip />
        {children}
      </body>
    </html>
  );
}

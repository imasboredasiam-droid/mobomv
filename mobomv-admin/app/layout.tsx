import type { Metadata, Viewport } from "next";
import "./globals.css";
import AdStrip from "@/components/AdStrip";

export const metadata: Metadata = {
  title: "MoboMV | Build a PC in 3D",
  description: "Motherboard of the Maldives. Made in the Maldives.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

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

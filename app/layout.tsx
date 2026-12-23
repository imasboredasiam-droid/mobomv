import type { Metadata, Viewport } from "next";
import "./globals.css";
import AdStrip from "@/components/AdStrip";

export const metadata: Metadata = {
 title: "MoboMV | The Motherboard of the Maldives",
  description: "save more to have more| your PC. Made in the Maldives.",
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

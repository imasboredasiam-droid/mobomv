import type { Metadata, Viewport } from "next";
import "./globals.css";
import AdStrip from "@/components/AdStrip";
import AlertKeeper from "@/components/AlertKeeper";
import { Analytics } from "@vercel/analytics/next";

// The site's address. Vercel fills in your own domain by itself once you add one.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "mobomv.vercel.app"}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "MoboMV | The Motherboard of the Maldives",
  description: "Pick PC parts, see your build in 3D and check that it all fits. Made in the Maldives.",
  // Tells Google the real address of each page, so links with extra bits from Instagram or TikTok count as the same page.
  alternates: { canonical: "./" },
  // The picture shown when someone shares a link is app/opengraph-image.png.
  openGraph: { siteName: "MoboMV", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

// Tells Google that this site is called MoboMV, and that the Instagram page belongs to it.
const about = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "MoboMV", alternateName: ["Mobo MV", "mobomv"], url: `${SITE}/` },
    { "@type": "Organization", name: "MoboMV", url: `${SITE}/`, logo: `${SITE}/icon.svg`, sameAs: ["https://www.instagram.com/mobomvofficial"] },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets light or dark before the page paints, so it doesn't flash. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("mobomv-theme")==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}` }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about) }} />
      </head>
      <body>
        <AlertKeeper />
        <AdStrip />
        {children}
  <Analytics />
      </body>
    </html>
  );
}

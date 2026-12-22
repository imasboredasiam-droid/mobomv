import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MoboMV | Build a PC in 3D",
  description: "Pick PC parts, see them in 3D and check they fit together. Made in the Maldives.",
};

// Applies the saved light/dark choice before the page paints, so there is no flash.
const themeScript = `try{var t=localStorage.getItem("mobomv-theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}

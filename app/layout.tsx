
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MoboMV | Build Your Dream PC",
  description: "Design, customize and build your dream PC with MoboMV.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

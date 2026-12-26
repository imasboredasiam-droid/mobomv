import type { NextConfig } from "next";

// Security headers sent with every page. They don't change how the site looks.
const securityHeaders = [
  // Never show this site inside another site (stops clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Don't let the browser guess file types (an upload can't be run as code).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites only see "mobomv.vercel.app", not the exact page someone came from.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The site never needs the camera, microphone or location.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Always use the secure https version of the site.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

import type { MetadataRoute } from "next";

// The list of pages for Google. The site shows it at /sitemap.xml. Add a line here when you add a new page.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "mobomv.vercel.app"}`;
const PAGES = ["/", "/builder", "/rankings", "/rankings/submit", "/improve", "/shop"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: SITE + page }));
}

import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/stripe";

const publicPaths = [
  "",
  "/pricing",
  "/features",
  "/faq",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/disclaimer",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getAppUrl();
  const now = new Date();

  return publicPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.6,
  }));
}

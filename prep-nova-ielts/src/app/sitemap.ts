import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/articles";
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
  "/blog",
];

// Built per request so newly published articles show up without a deploy.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl();
  const now = new Date();

  const pages: MetadataRoute.Sitemap = publicPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/blog" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.6,
  }));

  // Republished articles (with a source URL) point at their original instead.
  const articles = await getPublishedArticles().catch(() => []);
  for (const article of articles) {
    if (article.sourceUrl) continue;
    pages.push({
      url: `${baseUrl}/blog/${article.slug}`,
      lastModified: article.publishedAt ?? now,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  return pages;
}

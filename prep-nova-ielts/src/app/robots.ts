import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/stripe";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/admin/",
        "/dashboard",
        "/dashboard/",
        "/billing",
        "/profile",
        "/notifications",
        "/mistakes",
        "/progress",
        "/study-plan",
        "/vocabulary",
        "/writing",
        "/speaking",
        "/full-mock",
        "/tests",
        "/tests/",
        "/ask-ai",
        "/resources",
        "/articles",
        "/onboarding",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

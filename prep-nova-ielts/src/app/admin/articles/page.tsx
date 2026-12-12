import type { Metadata } from "next";
import { AdminArticleManager } from "@/components/admin/admin-article-manager";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getAdminArticles } from "@/lib/articles";

export const metadata: Metadata = { title: "Admin · Articles" };

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const articles = await getAdminArticles();

  return (
    <>
      <AdminPageHeader
        title="Articles"
        description="Write, preview and publish IELTS guides and reading pieces for the learner Articles page."
        eyebrow="Content"
        tone="teal"
      />
      <AdminArticleManager
        initialArticles={articles.map(({ author, ...article }) => ({
          ...article,
          publishedAt: article.publishedAt?.toISOString() ?? null,
          updatedAt: article.updatedAt.toISOString(),
          authorName: author?.name ?? null,
        }))}
      />
    </>
  );
}

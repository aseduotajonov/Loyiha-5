import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCardLink } from "@/components/articles/article-card";
import { PageHeader } from "@/components/marketing/page-header";
import { getPublishedArticles } from "@/lib/articles";

export const metadata: Metadata = {
  title: "IELTS blog: strategies, band scores and practice tips",
  description:
    "Free IELTS guides from PrepNova: Listening, Reading, Writing and Speaking strategies, band-score explanations and exam-day advice.",
  alternates: { canonical: "/blog" },
};

// Read at request time: articles change from the admin panel, and the build
// does not need a database connection.
export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const articles = await getPublishedArticles();

  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        eyebrow="Blog"
        title="IELTS guides,"
        highlight="free to read."
        description="Exam strategies, band-score explanations and practice advice from the PrepNova team."
      />

      <section className="px-5 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1100px]">
          {articles.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <ArticleCardLink
                  key={article.id}
                  article={article}
                  basePath="/blog"
                />
              ))}
            </div>
          ) : (
            <p className="mx-auto max-w-xl text-center text-base leading-7 text-muted-foreground">
              The first articles are being written. Meanwhile you can{" "}
              <Link
                href="/register"
                className="font-semibold text-primary underline underline-offset-2"
              >
                create a free account
              </Link>{" "}
              and start practising.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

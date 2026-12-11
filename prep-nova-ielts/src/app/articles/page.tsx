import type { Metadata } from "next";
import Link from "next/link";
import {
  ArticleCardLink,
  ArticleCover,
  formatArticleDate,
} from "@/components/articles/article-card";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { getPublishedArticles } from "@/lib/articles";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Articles" };

export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  await requireAuth("/articles");
  const articles = await getPublishedArticles();

  return (
    <StudentShell
      title="Articles"
      description="Guides, strategies and reading practice from the PrepNova team."
    >
      <div className="grid gap-6">
        {articles.length ? (
          <>
            <FeaturedArticle article={articles[0]} />
            {articles.length > 1 ? (
              <section
                aria-label="More articles"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
              >
                {articles.slice(1).map((article) => (
                  <ArticleCardLink key={article.id} article={article} />
                ))}
              </section>
            ) : null}
          </>
        ) : (
          <section className="pn-learner-hero pn-tone-teal rounded-[28px] p-6 sm:p-10 lg:p-12">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="articles" className="h-3.5 w-3.5" />
              Coming soon
            </p>
            <h2 className="mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              The first articles are{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                being written
              </span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              Exam strategies, band-score explanations and reading practice
              will appear here as soon as they are published.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/resources"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
              >
                Browse free resources
                <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link
                href="/tests"
                className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                Practise a test
              </Link>
            </div>
          </section>
        )}
      </div>
    </StudentShell>
  );
}

function FeaturedArticle({
  article,
}: {
  article: Awaited<ReturnType<typeof getPublishedArticles>>[number];
}) {
  return (
    <Link
      href={`/articles/${article.slug}`}
      className="glass-card glass-card-interactive group grid overflow-hidden rounded-3xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      <ArticleCover
        article={article}
        className="aspect-[16/9] lg:aspect-auto lg:min-h-80"
        priority
      />
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
          Latest · {article.category}
        </p>
        <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-foreground group-hover:text-primary sm:text-3xl">
          {article.title}
        </h2>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
          {article.excerpt}
        </p>
        <p className="mt-5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {article.publishedAt ? formatArticleDate(article.publishedAt) : null}
          <span aria-hidden="true">·</span>
          {article.readingMinutes} min read
        </p>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
          Read article
          <PrepNovaIcon
            name="arrow-right"
            className="h-4 w-4 transition group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </Link>
  );
}

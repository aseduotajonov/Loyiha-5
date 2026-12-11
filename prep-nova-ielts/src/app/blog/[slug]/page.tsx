import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/articles/article-body";
import {
  ArticleCardLink,
  formatArticleDate,
} from "@/components/articles/article-card";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { articleSkillOptions } from "@/constants/articles";
import { getPublishedArticleBySlug, getRelatedArticles } from "@/lib/articles";

export const dynamic = "force-dynamic";

type BlogArticlePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  if (!article) return { title: "Article not found" };

  return {
    title: article.title,
    description: article.excerpt,
    // A republished article points search engines at its original source.
    alternates: { canonical: article.sourceUrl || `/blog/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.excerpt,
      publishedTime: article.publishedAt?.toISOString(),
      ...(article.coverImageUrl
        ? { images: [{ url: article.coverImageUrl }] }
        : {}),
    },
  };
}

export default async function BlogArticlePage({
  params,
}: BlogArticlePageProps) {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  if (!article) notFound();

  const related = await getRelatedArticles(article);
  const skill = articleSkillOptions.find(
    (option) => option.value === article.skill,
  );

  return (
    <div className="bg-surface px-5 py-12 dark:bg-background sm:px-6 lg:px-8 lg:py-16">
      <div className="mx-auto grid max-w-[1100px] gap-10">
        <article className="mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card">
          {article.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={article.coverImageUrl}
              alt=""
              className="aspect-[16/9] w-full bg-muted object-cover"
            />
          ) : null}
          <div className="px-5 py-6 sm:px-10 sm:py-9">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
              {skill ? `${article.category} · ${skill.label}` : article.category}
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              {article.title}
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border pb-5 text-xs font-medium text-muted-foreground">
              <Link
                href="/blog"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-semibold text-foreground transition hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PrepNovaIcon
                  name="arrow-right"
                  className="h-3.5 w-3.5 rotate-180"
                />
                All articles
              </Link>
              {article.author?.name ? (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  By {article.author.name}
                </span>
              ) : null}
              {article.publishedAt ? (
                <time
                  className="rounded-full bg-muted px-2.5 py-1"
                  dateTime={article.publishedAt.toISOString()}
                >
                  {formatArticleDate(article.publishedAt)}
                </time>
              ) : null}
              <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                {article.readingMinutes} min read
              </span>
            </div>

            <ArticleBody
              body={article.body}
              className="mx-auto mt-7 max-w-[68ch]"
            />

            {article.sourceName ||
            (article.license && article.license !== "Original (PrepNova)") ? (
              <aside className="mx-auto mt-10 max-w-[68ch] rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
                {article.sourceName ? (
                  <>
                    Originally published by{" "}
                    {article.sourceUrl ? (
                      <a
                        href={article.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="font-semibold text-primary underline underline-offset-2"
                      >
                        {article.sourceName}
                      </a>
                    ) : (
                      <span className="font-semibold text-foreground">
                        {article.sourceName}
                      </span>
                    )}
                    .{" "}
                  </>
                ) : null}
                {article.license ? <>Licence: {article.license}.</> : null}
              </aside>
            ) : null}

            <div className="mx-auto mt-10 flex max-w-[68ch] flex-col gap-3 rounded-2xl bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-foreground">
                Put this into practice with real IELTS-style tests.
              </p>
              <Link
                href="/register"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Start free
              </Link>
            </div>
          </div>
        </article>

        {related.length ? (
          <section aria-labelledby="related-articles">
            <h2
              id="related-articles"
              className="text-xl font-bold text-foreground"
            >
              Keep reading
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ArticleCardLink key={item.id} article={item} basePath="/blog" />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/articles/article-body";
import {
  ArticleCardLink,
  formatArticleDate,
} from "@/components/articles/article-card";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { articleSkillOptions } from "@/constants/articles";
import { getPublishedArticleBySlug, getRelatedArticles } from "@/lib/articles";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type ArticlePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  return article
    ? {
        title: article.title,
        description: article.excerpt,
        robots: { index: false },
      }
    : { title: "Article not found" };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  await requireAuth(`/articles/${slug}`);
  const article = await getPublishedArticleBySlug(slug);
  if (!article) notFound();

  const related = await getRelatedArticles(article);
  const skill = articleSkillOptions.find(
    (option) => option.value === article.skill,
  );

  return (
    <StudentShell
      eyebrow={
        skill ? `${article.category} · ${skill.label}` : article.category
      }
      title={article.title}
      description={article.excerpt}
    >
      <div className="grid gap-8">
        <article className="surface-card mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border">
          {article.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={article.coverImageUrl}
              alt=""
              className="aspect-[16/9] w-full bg-muted object-cover"
            />
          ) : null}
          <div className="px-5 py-6 sm:px-10 sm:py-9">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border pb-5 text-xs font-medium text-muted-foreground">
              <Link
                href="/articles"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-semibold text-foreground transition hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PrepNovaIcon
                  name="arrow-right"
                  className="h-3.5 w-3.5 rotate-180"
                />
                All articles
              </Link>
              {article.author?.name ? (
                <span className="rounded-full bg-muted px-2.5 py-1">By {article.author.name}</span>
              ) : null}
              {article.publishedAt ? (
                <time className="rounded-full bg-muted px-2.5 py-1" dateTime={article.publishedAt.toISOString()}>
                  {formatArticleDate(article.publishedAt)}
                </time>
              ) : null}
              <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">{article.readingMinutes} min read</span>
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
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {related.map((item) => (
                <ArticleCardLink key={item.id} article={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </StudentShell>
  );
}

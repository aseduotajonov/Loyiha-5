import Link from "next/link";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import type { ArticleCard } from "@/lib/articles";

const skillCover: Record<string, { icon: PrepNovaIconName; tone: string }> = {
  LISTENING: {
    icon: "listening",
    tone: "from-listening-subtle to-surface text-listening-strong",
  },
  READING: {
    icon: "reading",
    tone: "from-reading-subtle to-surface text-reading-strong",
  },
  WRITING: {
    icon: "writing",
    tone: "from-writing-subtle to-surface text-writing-strong",
  },
  SPEAKING: {
    icon: "speaking",
    tone: "from-speaking-subtle to-surface text-speaking-strong",
  },
};

const defaultCover = {
  icon: "articles" as PrepNovaIconName,
  tone: "from-primary-subtle to-surface text-primary",
};

type CoverArticle = Pick<ArticleCard, "coverImageUrl" | "skill">;

export function ArticleCover({
  article,
  className = "",
  priority = false,
}: {
  article: CoverArticle;
  className?: string;
  priority?: boolean;
}) {
  if (article.coverImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={article.coverImageUrl}
        alt=""
        loading={priority ? "eager" : "lazy"}
        className={`h-full w-full bg-muted object-cover ${className}`}
      />
    );
  }

  const cover = (article.skill && skillCover[article.skill]) || defaultCover;
  return (
    <div
      aria-hidden="true"
      className={`grid h-full w-full place-items-center bg-gradient-to-br ${cover.tone} ${className}`}
    >
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-surface/80 shadow-sm">
        <PrepNovaIcon name={cover.icon} className="h-8 w-8" />
      </span>
    </div>
  );
}

export function ArticleCardLink({
  article,
  basePath = "/articles",
}: {
  article: ArticleCard;
  /** "/blog" for the public copy of an article, "/articles" inside the app. */
  basePath?: "/articles" | "/blog";
}) {
  return (
    <Link
      href={`${basePath}/${article.slug}`}
      className="glass-card-interactive group flex flex-col overflow-hidden rounded-3xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArticleCover article={article} className="aspect-[16/9]" />
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
          {article.category}
        </p>
        <h3 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-foreground group-hover:text-primary">
          {article.title}
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-muted-foreground">
          {article.excerpt}
        </p>
        <p className="mt-4 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {article.publishedAt ? formatArticleDate(article.publishedAt) : null}
          <span aria-hidden="true">·</span>
          {article.readingMinutes} min read
        </p>
      </div>
    </Link>
  );
}

export function formatArticleDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

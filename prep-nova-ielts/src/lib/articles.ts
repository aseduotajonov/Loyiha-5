import { ContentStatus, Prisma, SkillType } from "@prisma/client";
import { estimateReadingMinutes } from "@/lib/article-format";
import { prisma } from "@/lib/prisma";
import type { ArticleInput } from "@/lib/validations/article";

const adminArticleSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  body: true,
  category: true,
  skill: true,
  coverImageUrl: true,
  sourceName: true,
  sourceUrl: true,
  license: true,
  readingMinutes: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
  author: { select: { name: true } },
} satisfies Prisma.ArticleSelect;

const articleCardSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  category: true,
  skill: true,
  coverImageUrl: true,
  readingMinutes: true,
  publishedAt: true,
  sourceUrl: true,
} satisfies Prisma.ArticleSelect;

export type AdminArticle = Prisma.ArticleGetPayload<{
  select: typeof adminArticleSelect;
}>;
export type ArticleCard = Prisma.ArticleGetPayload<{
  select: typeof articleCardSelect;
}>;

export class ArticleSlugTakenError extends Error {
  constructor() {
    super("Another article already uses this URL slug.");
    this.name = "ArticleSlugTakenError";
  }
}

export function getAdminArticles() {
  return prisma.article.findMany({
    orderBy: { updatedAt: "desc" },
    select: adminArticleSelect,
  });
}

export function getPublishedArticles() {
  return prisma.article.findMany({
    where: { status: ContentStatus.PUBLISHED },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    select: articleCardSelect,
  });
}

export function getPublishedArticleBySlug(slug: string) {
  return prisma.article.findFirst({
    where: { slug, status: ContentStatus.PUBLISHED },
    select: adminArticleSelect,
  });
}

export function getRelatedArticles(article: {
  id: string;
  skill: SkillType | null;
  category: string;
}) {
  return prisma.article.findMany({
    where: {
      status: ContentStatus.PUBLISHED,
      id: { not: article.id },
      OR: [
        { category: article.category },
        ...(article.skill ? [{ skill: article.skill }] : []),
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: 3,
    select: articleCardSelect,
  });
}

export async function createArticle(input: ArticleInput, authorId: string) {
  const slug = input.slug
    ? await claimSlug(input.slug)
    : await resolveSlug(input.title);
  return withSlugGuard(() =>
    prisma.article.create({
      data: {
        ...articleData(input),
        slug,
        authorId,
        publishedAt:
          input.status === ContentStatus.PUBLISHED ? new Date() : null,
      },
      select: adminArticleSelect,
    }),
  );
}

export async function updateArticle(id: string, input: ArticleInput) {
  const existing = await prisma.article.findUnique({
    where: { id },
    select: { slug: true, publishedAt: true },
  });
  if (!existing) return null;

  const requested = input.slug ? slugify(input.slug) : existing.slug;
  const slug =
    requested === existing.slug
      ? existing.slug
      : await claimSlug(requested, id);

  return withSlugGuard(() =>
    prisma.article.update({
      where: { id },
      data: {
        ...articleData(input),
        slug,
        publishedAt: firstPublishedAt(existing.publishedAt, input.status),
      },
      select: adminArticleSelect,
    }),
  );
}

export async function setArticleStatus(id: string, status: ContentStatus) {
  const existing = await prisma.article.findUnique({
    where: { id },
    select: { publishedAt: true },
  });
  if (!existing) return null;

  return prisma.article.update({
    where: { id },
    data: {
      status,
      publishedAt: firstPublishedAt(existing.publishedAt, status),
    },
    select: adminArticleSelect,
  });
}

export async function deleteArticle(id: string) {
  const result = await prisma.article.deleteMany({ where: { id } });
  return result.count > 0;
}

function articleData(input: ArticleInput) {
  return {
    title: input.title,
    excerpt: input.excerpt,
    body: input.body,
    category: input.category,
    skill: (input.skill as SkillType | null | undefined) ?? null,
    coverImageUrl: input.coverImageUrl,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    license: input.license,
    status: input.status as ContentStatus,
    readingMinutes: estimateReadingMinutes(input.body),
  };
}

/** Keep the original publish date; stamp one the first time an article goes live. */
function firstPublishedAt(current: Date | null, status: string) {
  if (current) return current;
  return status === ContentStatus.PUBLISHED ? new Date() : null;
}

async function resolveSlug(value: string, ignoreId?: string) {
  const base = slugify(value) || "article";
  let slug = base;
  let index = 1;

  while (true) {
    const taken = await prisma.article.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!taken || taken.id === ignoreId) return slug;
    index += 1;
    slug = `${base}-${index}`;
  }
}

/** An explicitly chosen slug must be free; it is never silently renamed. */
async function claimSlug(value: string, ignoreId?: string) {
  const slug = slugify(value);
  if (!slug) throw new ArticleSlugTakenError();
  const taken = await prisma.article.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (taken && taken.id !== ignoreId) throw new ArticleSlugTakenError();
  return slug;
}

async function withSlugGuard<T>(write: () => Promise<T>) {
  try {
    return await write();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ArticleSlugTakenError();
    }
    throw error;
  }
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}

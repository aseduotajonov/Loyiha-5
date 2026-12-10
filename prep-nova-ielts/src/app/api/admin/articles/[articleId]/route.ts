import { ContentStatus, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin";
import {
  ArticleSlugTakenError,
  deleteArticle,
  setArticleStatus,
  updateArticle,
} from "@/lib/articles";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { articleSchema } from "@/lib/validations/article";

type RouteContext = {
  params: Promise<{ articleId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN || !session.user.id) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const { articleId } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.statusOnly) {
    if (!Object.values(ContentStatus).includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    const article = await setArticleStatus(articleId, body.status);
    if (!article)
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404 },
      );
    await logAdminAction({
      adminId: session.user.id,
      action: "article.status",
      entityType: "Article",
      entityId: article.id,
      metadata: { status: article.status },
    });
    return NextResponse.json({ article });
  }

  const parsed = articleSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Check the highlighted fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const article = await updateArticle(articleId, parsed.data);
    if (!article)
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404 },
      );
    await logAdminAction({
      adminId: session.user.id,
      action: "article.update",
      entityType: "Article",
      entityId: article.id,
      metadata: { title: article.title, status: article.status },
    });
    return NextResponse.json({ article });
  } catch (error) {
    if (error instanceof ArticleSlugTakenError) {
      return NextResponse.json(
        { error: error.message, issues: { slug: [error.message] } },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN || !session.user.id) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const { articleId } = await context.params;
  const deleted = await deleteArticle(articleId);
  if (!deleted)
    return NextResponse.json({ error: "Article not found." }, { status: 404 });

  await logAdminAction({
    adminId: session.user.id,
    action: "article.delete",
    entityType: "Article",
    entityId: articleId,
  });
  return NextResponse.json({ ok: true });
}

import { UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin";
import {
  ArticleSlugTakenError,
  createArticle,
  getAdminArticles,
} from "@/lib/articles";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { articleSchema } from "@/lib/validations/article";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  }

  return NextResponse.json({ articles: await getAdminArticles() });
}

export async function POST(request: Request) {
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

  const body = await request.json().catch(() => null);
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
    const article = await createArticle(parsed.data, session.user.id);
    await logAdminAction({
      adminId: session.user.id,
      action: "article.create",
      entityType: "Article",
      entityId: article.id,
      metadata: { title: article.title, status: article.status },
    });
    return NextResponse.json({ article }, { status: 201 });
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

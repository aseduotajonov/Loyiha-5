import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { reviewVocabularyItem } from "@/lib/vocabulary";
import { vocabularyReviewSchema } from "@/lib/validations/learning";

type RouteContext = {
  params: Promise<{ itemId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const denial = await getPlanAccessDenial(session.user.id, "vocabularyNotebook");
  if (denial) return denial;

  const body = await request.json().catch(() => null);
  const parsed = vocabularyReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review rating." }, { status: 400 });
  }

  const { itemId } = await context.params;
  const item = await reviewVocabularyItem(session.user.id, itemId, parsed.data.rating);
  if (!item) return NextResponse.json({ error: "Word not found." }, { status: 404 });
  return NextResponse.json({ item });
}

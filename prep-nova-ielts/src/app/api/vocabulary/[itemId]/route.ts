import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { deleteVocabularyItem, updateVocabularyItem } from "@/lib/vocabulary";
import { vocabularyItemSchema } from "@/lib/validations/learning";

type RouteContext = {
  params: Promise<{ itemId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const denial = await getPlanAccessDenial(session.user.id, "vocabularyNotebook");
  if (denial) return denial;

  const body = await request.json().catch(() => null);
  const parsed = vocabularyItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid vocabulary item." },
      { status: 400 },
    );
  }

  const { itemId } = await context.params;
  const item = await updateVocabularyItem(session.user.id, itemId, parsed.data);
  if (!item) return NextResponse.json({ error: "Word not found." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const denial = await getPlanAccessDenial(session.user.id, "vocabularyNotebook");
  if (denial) return denial;

  const { itemId } = await context.params;
  const item = await deleteVocabularyItem(session.user.id, itemId);
  if (!item) return NextResponse.json({ error: "Word not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

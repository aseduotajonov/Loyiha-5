import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { saveVocabularyItem } from "@/lib/vocabulary";
import { vocabularyItemSchema } from "@/lib/validations/learning";

export async function POST(request: Request) {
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

  const item = await saveVocabularyItem(session.user.id, parsed.data);
  return NextResponse.json({ item }, { status: 201 });
}

import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { getVocabularySuggestions } from "@/lib/vocabulary";
import { limitUser } from "@/lib/rate-limit";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const limited = await limitUser(session.user.id, "ai");
  if (limited) return limited;
  const denial = await getPlanAccessDenial(session.user.id, "vocabularyNotebook");
  if (denial) return denial;

  const result = await getVocabularySuggestions(session.user.id);
  return NextResponse.json(result);
}

import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { updateMistakeStatus } from "@/lib/mistakes";
import { mistakeStatusSchema } from "@/lib/validations/learning";

type RouteContext = {
  params: Promise<{ mistakeId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const denial = await getPlanAccessDenial(session.user.id, "mistakeNotebook");
  if (denial) return denial;

  const body = await request.json().catch(() => null);
  const parsed = mistakeStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mistake status." }, { status: 400 });
  }

  const { mistakeId } = await context.params;
  const mistake = await updateMistakeStatus(session.user.id, mistakeId, parsed.data.status);
  if (!mistake) return NextResponse.json({ error: "Mistake not found." }, { status: 404 });
  return NextResponse.json({ mistake });
}

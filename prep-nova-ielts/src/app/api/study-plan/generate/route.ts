import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { generatePersonalizedStudyPlan } from "@/lib/study-plan";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const denial = await getPlanAccessDenial(session.user.id, "aiStudyPlan");
  if (denial) return denial;

  const plan = await generatePersonalizedStudyPlan(session.user.id);
  return NextResponse.json({ planId: plan.id });
}

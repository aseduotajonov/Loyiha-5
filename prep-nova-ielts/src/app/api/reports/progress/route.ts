import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPlanAccessDenial } from "@/lib/api-plan-access";
import { getProgressReport, progressReportToCsv } from "@/lib/reports";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const denial = await getPlanAccessDenial(session.user.id, "downloadableReports");
  if (denial) return denial;

  const csv = progressReportToCsv(await getProgressReport(session.user.id));
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="prepnova-progress-report.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}

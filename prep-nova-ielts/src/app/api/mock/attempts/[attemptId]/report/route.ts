import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getMockReportCsv } from "@/lib/mock-tests";
import { PlanAccessError } from "@/lib/subscription";

type RouteContext = {
  params: Promise<{ attemptId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const { attemptId } = await context.params;
  const url = new URL(request.url);
  const requirePremiumReport = url.searchParams.get("premium") === "1";

  try {
    const csv = await getMockReportCsv({
      userId: session.user.id,
      attemptId,
      requirePremiumReport,
    });

    if (!csv) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="prepnova-mock-${attemptId}.csv"`,
      },
    });
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to download report." },
      { status: 400 },
    );
  }
}

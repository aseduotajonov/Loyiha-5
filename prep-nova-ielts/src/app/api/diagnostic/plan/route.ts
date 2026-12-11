import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { DIAGNOSTIC_PATHS, startDiagnostic } from "@/lib/diagnostic-plan";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";

/**
 * Form endpoint behind the Diagnostic page: builds a new diagnostic from the
 * question bank (or re-picks the sections of an untouched one).
 */
export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return seeOther(`/login?callbackUrl=${DIAGNOSTIC_PATHS.overview}`);
  }

  // When the monthly allowance is used up nothing is built; the page explains why.
  await startDiagnostic(session.user.id);
  return seeOther(DIAGNOSTIC_PATHS.overview);
}

/** Relative redirect, so the browser stays on the host it posted from. */
function seeOther(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}

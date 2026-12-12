import { handleDiagnosticAttempt } from "../handler";

export async function POST(request: Request) {
  return handleDiagnosticAttempt(request, true);
}

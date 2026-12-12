import { handleFullMockAttempt } from "./handler";

export async function POST(request: Request) {
  return handleFullMockAttempt(request, false);
}

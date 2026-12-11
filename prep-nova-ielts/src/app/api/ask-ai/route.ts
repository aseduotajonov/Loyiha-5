import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { chatCompletion, getAiConfig, readChatCompletionStream } from "@/lib/ai-provider";
import { askAiRequestSchema, buildAskAiInstructions, trimAskAiHistory } from "@/lib/ask-ai";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitAskAiDaily, limitUser } from "@/lib/rate-limit";
import { getSubscriptionAccess } from "@/lib/subscription";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const parsed = askAiRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chat message." }, { status: 400 });
  }

  const config = getAiConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Ask AI is not available right now. Please try again later." },
      { status: 503 },
    );
  }

  const limited = await limitUser(session.user.id, "ai");
  if (limited) return limited;
  const access = await getSubscriptionAccess(session.user.id);
  const overDaily = await limitAskAiDaily(
    session.user.id,
    access.entitlements.askAiDaily,
  );
  if (overDaily) return overDaily;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      profile: { select: { targetBand: true, currentIeltsLevel: true, examDate: true } },
    },
  });

  let upstream: Response;
  try {
    upstream = await chatCompletion(
      config,
      {
        stream: true,
        maxTokens: 2000,
        reasoning: "low",
        messages: [
          {
            role: "system",
            content: buildAskAiInstructions({
              name: user?.name,
              targetBand: user?.profile?.targetBand,
              currentBand: user?.profile?.currentIeltsLevel,
              examDate: user?.profile?.examDate,
            }),
          },
          ...trimAskAiHistory(parsed.data.messages),
        ],
      },
      request.signal,
    );
  } catch {
    return NextResponse.json({ error: "Could not reach the AI service." }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    console.error("Ask AI upstream error", config.provider, upstream.status, detail.slice(0, 500));
    const busy = upstream.status === 429 || upstream.status === 413;
    return NextResponse.json(
      {
        error: busy
          ? "Ask AI is busy right now. Please wait a minute and try again."
          : "The AI could not answer right now. Please try again.",
      },
      { status: busy ? 429 : 502 },
    );
  }

  const upstreamBody = upstream.body;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const delta of readChatCompletionStream(upstreamBody)) {
          controller.enqueue(encoder.encode(delta));
        }
        controller.close();
      } catch (error) {
        console.error("Ask AI stream failed", error);
        controller.error(error);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

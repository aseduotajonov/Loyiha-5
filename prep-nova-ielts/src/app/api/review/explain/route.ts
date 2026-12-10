import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitUser } from "@/lib/rate-limit";

const explainSchema = z.object({
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const limited = await limitUser(session.user.id, "ai");
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = explainSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid explanation request." }, { status: 400 });
  }

  const answer = await prisma.attemptAnswer.findFirst({
    where: {
      attemptId: parsed.data.attemptId,
      questionId: parsed.data.questionId,
      attempt: { userId: session.user.id },
    },
    include: {
      selectedOption: true,
      question: {
        include: {
          section: true,
          options: { orderBy: { order: "asc" } },
        },
      },
    },
  });

  if (!answer) {
    return NextResponse.json({ error: "Answer not found." }, { status: 404 });
  }

  const fallback =
    answer.question.explanation ??
    "Review the relevant passage or audio part and compare your answer with the official answer.";

  if (answer.isCorrect) {
    return NextResponse.json({ explanation: fallback, source: "stored" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ explanation: fallback, source: "stored" });
  }

  const userAnswer = answer.selectedOption?.text ?? answer.textAnswer ?? "Skipped";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content:
              "You explain IELTS practice mistakes concisely. Do not invent source text. Use the stored question, answer, and explanation only.",
          },
          {
            role: "user",
            content: [
              `Question: ${answer.question.prompt}`,
              `Question type: ${answer.question.questionType}`,
              `User answer: ${userAnswer}`,
              `Correct answer: ${answer.question.correctAnswer ?? "Not set"}`,
              `Stored explanation: ${fallback}`,
              "Explain why the user's answer is wrong and what to learn next in 3-5 short sentences.",
            ].join("\n"),
          },
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ explanation: fallback, source: "stored" });
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: { content?: { text?: string }[] }[];
    };
    const explanation =
      data.output_text ??
      data.output?.flatMap((item) => item.content ?? []).find((item) => item.text)?.text ??
      fallback;

    return NextResponse.json({ explanation, source: "ai" });
  } catch {
    return NextResponse.json({ explanation: fallback, source: "stored" });
  }
}

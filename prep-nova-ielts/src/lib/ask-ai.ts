import { z } from "zod";

export const ASK_AI_MAX_MESSAGES = 20;
export const ASK_AI_MAX_MESSAGE_LENGTH = 4000;

export const askAiRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(ASK_AI_MAX_MESSAGE_LENGTH),
      }),
    )
    .min(1)
    .max(ASK_AI_MAX_MESSAGES)
    .refine((messages) => messages[messages.length - 1]?.role === "user", {
      message: "The last message must come from the learner.",
    }),
});

export type AskAiMessage = z.infer<typeof askAiRequestSchema>["messages"][number];

export type AskAiLearnerContext = {
  name?: string | null;
  targetBand?: number | null;
  currentBand?: number | null;
  examDate?: Date | null;
};

export function buildAskAiInstructions(context: AskAiLearnerContext, now = new Date()) {
  const facts: string[] = [];
  if (context.name) facts.push(`Learner's first name: ${context.name.split(" ")[0]}`);
  if (context.targetBand) facts.push(`Target band: ${context.targetBand}`);
  if (context.currentBand) facts.push(`Current band: ${context.currentBand}`);
  if (context.examDate) {
    const days = Math.ceil((context.examDate.getTime() - now.getTime()) / 86_400_000);
    if (days >= 0) facts.push(`Exam in ${days} day${days === 1 ? "" : "s"}`);
  }

  return [
    "You are PrepNova's IELTS tutor. Help the learner prepare for IELTS Listening, Reading, Writing and Speaking: explain question types, strategies, grammar, vocabulary and band descriptors, and give feedback on short pieces of their writing.",
    "Stay on IELTS and English learning. If asked about something unrelated, say briefly that you can only help with IELTS preparation.",
    "Never claim a score is official. Any band you mention is an estimate.",
    "Reply in the language the learner writes in. Keep answers short and practical. Use plain text: short paragraphs and lines starting with '- ' for lists. Do not use markdown headings, bold or tables.",
    "For a full Task 1 or Task 2 essay, give brief feedback and suggest the Writing section of PrepNova for a detailed criterion-by-criterion check.",
    facts.length ? `Known about the learner:\n${facts.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Characters of chat history sent per request; keeps prompts inside small free-tier token limits. */
export const ASK_AI_HISTORY_CHAR_BUDGET = 12_000;

/**
 * Keeps the newest messages that fit the budget. The latest learner message is always kept,
 * and the kept history starts with a learner message.
 */
export function trimAskAiHistory(messages: AskAiMessage[], budget = ASK_AI_HISTORY_CHAR_BUDGET) {
  const kept: AskAiMessage[] = [];
  let used = 0;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (kept.length && used + message.content.length > budget) break;
    kept.unshift(message);
    used += message.content.length;
  }
  while (kept.length > 1 && kept[0].role !== "user") kept.shift();
  return kept;
}

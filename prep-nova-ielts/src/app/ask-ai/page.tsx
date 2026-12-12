import type { Metadata } from "next";
import { AskAiChat } from "@/components/ask-ai/ask-ai-chat";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Ask AI" };

export default async function AskAiPage() {
  const session = await requireAuth("/ask-ai");
  const firstName = session.user.name?.trim().split(/\s+/)[0] ?? null;

  return (
    <StudentShell title="Ask AI" description="Chat with an IELTS tutor about any part of the exam.">
      <AskAiChat firstName={firstName} />
    </StudentShell>
  );
}

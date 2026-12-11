import type { Metadata } from "next";
import { NotificationCenter } from "@/components/student/notification-center";
import { StudentShell } from "@/components/student/student-shell";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Notifications" };

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await requireAuth();
  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, title: true, message: true, type: true, readAt: true, createdAt: true },
  });

  return (
    <StudentShell
      eyebrow="Account"
      title="Notifications"
      description="Evaluation, study-plan, attempt, and subscription updates connected to this account."
    >
      <NotificationCenter initialItems={notifications} />
    </StudentShell>
  );
}

import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ImportWorkflow } from "@/components/ielts/import-workflow";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Admin · Import IELTS test" };
export const dynamic = "force-dynamic";
export default async function ImportPage() {
  const session = await requireRole(["ADMIN"]);
  const [jobs, tests] = await Promise.all([
    prisma.importJob.findMany({
      where: { ownerId: session.user.id },
      take: 50,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        filename: true,
        status: true,
        page: true,
        pageCount: true,
        progress: true,
        error: true,
        testId: true,
        revision: true,
      },
    }),
    prisma.test.findMany({ select: { tags: true } }),
  ]);
  return (
    <>
      <AdminPageHeader
        title="Import IELTS PDF"
        description="Extract, review and publish through your existing test editor."
        eyebrow="Content"
        tone="violet"
      />
      <ImportWorkflow
        initialJobs={jobs}
        ownerId={session.user.id}
        collections={[...new Set(tests.flatMap((t) => t.tags))].sort()}
      />
    </>
  );
}

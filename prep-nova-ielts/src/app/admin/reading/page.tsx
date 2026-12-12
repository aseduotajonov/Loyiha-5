import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminReadingManager } from "@/components/reading/admin-reading-manager";
import { getAdminReadingTests } from "@/lib/reading";
import { requireRole } from "@/lib/rbac";

export const metadata: Metadata = { title: "Admin · Reading" };

export const dynamic = "force-dynamic";
export default async function AdminReadingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Math.min(10000, Number(query.page) || 1));
  const session = await requireRole(["ADMIN"]);
  const tests = await getAdminReadingTests(page);

  return (
    <>
      <AdminPageHeader
        title="Reading content"
        description="Create, edit, publish, and manage IELTS Reading tests from database-backed content."
        eyebrow="Content"
        tone="emerald"
      />
      <AdminReadingManager initialTests={tests} ownerId={session.user.id} />
      <nav
        className="flex items-center justify-center gap-2 text-sm"
        aria-label="Pagination"
      >
        {page > 1 && (
          <Link
            href={`/admin/reading?page=${page - 1}`}
            className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-4 font-semibold text-muted-foreground transition hover:text-foreground"
          >
            Previous
          </Link>
        )}
        <span className="inline-flex min-h-10 items-center rounded-full bg-primary/10 px-4 font-semibold text-primary">
          Page {page}
        </span>
        {tests.length === 25 && (
          <Link
            href={`/admin/reading?page=${page + 1}`}
            className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-4 font-semibold text-muted-foreground transition hover:text-foreground"
          >
            Next
          </Link>
        )}
      </nav>
    </>
  );
}

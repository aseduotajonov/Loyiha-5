import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminListeningManager } from "@/components/listening/admin-listening-manager";
import { getAdminListeningTests } from "@/lib/listening";
import { requireRole } from "@/lib/rbac";

export const metadata: Metadata = { title: "Admin · Listening" };
export const dynamic = "force-dynamic";
export default async function AdminListeningPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Math.min(10000, Number(query.page) || 1));
  const session = await requireRole(["ADMIN"]);
  const tests = await getAdminListeningTests(page);
  return (
    <>
      <AdminPageHeader
        title="Listening content"
        description="Create, import, review and publish IELTS Listening tests."
        eyebrow="Content"
        tone="sky"
      />
      <AdminListeningManager tests={tests} ownerId={session.user.id} />
      <nav
        className="flex items-center justify-center gap-2 text-sm"
        aria-label="Pagination"
      >
        {page > 1 && (
          <Link
            href={`/admin/listening?page=${page - 1}`}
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
            href={`/admin/listening?page=${page + 1}`}
            className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-4 font-semibold text-muted-foreground transition hover:text-foreground"
          >
            Next
          </Link>
        )}
      </nav>
    </>
  );
}

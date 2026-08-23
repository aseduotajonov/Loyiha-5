import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminReadingManager } from "@/components/reading/admin-reading-manager";
import { getAdminReadingTests } from "@/lib/reading";

export const dynamic = "force-dynamic";
export default async function AdminReadingPage() {
  const tests = await getAdminReadingTests();

  return (
    <>
      <AdminPageHeader
        title="Reading content"
        description="Create, edit, publish, and manage IELTS Reading tests from database-backed content."
      />
      <AdminReadingManager initialTests={tests} />
    </>
  );
}

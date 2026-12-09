import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { Button } from "@/components/ui/button";
export default function AdminTestsPage() {
  return (
    <>
      <AdminPageHeader
        title="Test management"
        description="Create manually or import an IELTS PDF, review the draft, then publish."
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/admin/reading">Create / edit Reading</Link>
        </Button>
        <Button asChild>
          <Link href="/admin/listening">Create / edit Listening</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/tests/import-ielts">Import IELTS PDF</Link>
        </Button>
      </div>
    </>
  );
}

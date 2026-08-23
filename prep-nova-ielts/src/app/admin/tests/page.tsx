import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export default function AdminTestsPage() {
  return (
    <>
      <AdminPageHeader
        title="Test management"
        description="Foundation for full mock tests, diagnostic tests, sections, questions, and publishing status."
      />
      <AdminSectionPlaceholder
        title="Tests foundation"
        description="CRUD workflows will attach here after the test authoring model is finalized."
      />
    </>
  );
}

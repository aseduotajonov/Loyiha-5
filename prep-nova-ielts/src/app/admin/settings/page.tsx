import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export default function AdminSettingsPage() {
  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Foundation for platform settings, AI limits, billing toggles, and notification defaults."
      />
      <AdminSectionPlaceholder
        title="Settings foundation"
        description="Configuration forms will attach here as platform-level settings are introduced."
      />
    </>
  );
}

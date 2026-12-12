import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export const metadata: Metadata = { title: "Admin · Settings" };

export default function AdminSettingsPage() {
  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Platform-wide configuration for AI limits, billing and notifications."
        eyebrow="System"
        tone="teal"
      />
      <AdminSectionPlaceholder
        title="No editable settings yet"
        description="These values are currently read from environment configuration. Forms will appear here as each setting moves into the admin console."
        planned={[
          "AI check limits per plan",
          "Billing provider toggles",
          "Notification defaults",
        ]}
      />
    </>
  );
}

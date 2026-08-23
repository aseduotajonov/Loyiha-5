import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export default function AdminAnalyticsPage() {
  return (
    <>
      <AdminPageHeader
        title="Analytics"
        description="Foundation for learning metrics, conversion metrics, test completion trends, and AI usage."
      />
      <AdminSectionPlaceholder
        title="Analytics foundation"
        description="Dashboard aggregates are available on the admin home page; charts can be added here next."
      />
    </>
  );
}

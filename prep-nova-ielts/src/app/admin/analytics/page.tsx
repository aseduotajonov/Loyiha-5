import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export const metadata: Metadata = { title: "Admin · Analytics" };

export default function AdminAnalyticsPage() {
  return (
    <>
      <AdminPageHeader
        title="Analytics"
        description="Learning, conversion, completion and AI-usage trends across the platform."
        eyebrow="Overview"
        tone="sky"
      />
      <AdminSectionPlaceholder
        title="Charts are not built yet"
        description="Headline totals already live on the admin dashboard. Trend charts will be added to this page."
        planned={[
          "Test completion over time",
          "Free → paid conversion",
          "AI checks per week",
          "Band score distribution",
          "Active learners by skill",
          "Revenue by plan",
        ]}
        link={{ href: "/admin", label: "See dashboard totals" }}
      />
    </>
  );
}

import type { Metadata } from "next";
import { Search, Users } from "lucide-react";
import { UserRole } from "@prisma/client";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  AdminUsersTable,
  type AdminPlanOption,
  type AdminUserRow,
} from "@/components/admin/admin-users-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminUsers } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin · Users" };

export const dynamic = "force-dynamic";
type AdminUsersPageProps = {
  searchParams: Promise<{
    q?: string;
    role?: string;
    subscription?: string;
  }>;
};

const roleValues = Object.values(UserRole);

export default async function AdminUsersPage({
  searchParams,
}: AdminUsersPageProps) {
  const params = await searchParams;
  const role = roleValues.includes(params.role as UserRole)
    ? (params.role as UserRole)
    : "ALL";
  const subscription = params.subscription || "ALL";
  const { users, plans } = await getAdminUsers({
    search: params.q,
    role,
    subscription,
  });

  const planOptions: AdminPlanOption[] = plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    slug: plan.slug,
    priceCents: plan.priceCents,
  }));

  const rows: AdminUserRow[] = users.map((user) => {
    const currentSubscription = user.subscriptions[0];

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
      currentPlanId: currentSubscription?.planId ?? null,
      currentPlanName: currentSubscription?.plan.name ?? "Free",
      attemptsCount: user._count.attempts,
      aiEvaluationsCount: user._count.aiEvaluations,
      recentAttempts: user.attempts.map((attempt) => ({
        id: attempt.id,
        testTitle: attempt.test.title,
        status: attempt.status,
        startedAt: attempt.startedAt.toISOString(),
        bandScore: attempt.result?.bandScore ?? null,
      })),
      recentEvaluations: user.aiEvaluations.map((evaluation) => ({
        id: evaluation.id,
        overallBand: evaluation.overallBand,
        createdAt: evaluation.createdAt.toISOString(),
      })),
    };
  });

  return (
    <>
      <AdminPageHeader
        title="User management"
        description="Search users, filter by role or subscription, edit profiles, manage access and review learning activity."
        eyebrow="People & billing"
        tone="emerald"
      />

      <form className="surface-card grid gap-3 rounded-3xl border p-4 lg:grid-cols-[1fr_180px_220px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            className="h-11 rounded-xl bg-card pl-9"
            placeholder="Search by name or email"
            aria-label="Search by name or email"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-foreground">
          <span className="sr-only">Role</span>
          <select
            name="role"
            defaultValue={role}
            className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All roles</option>
            {roleValues.map((roleValue) => (
              <option key={roleValue} value={roleValue}>
                {roleValue}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-foreground">
          <span className="sr-only">Subscription</span>
          <select
            name="subscription"
            defaultValue={subscription}
            className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All subscriptions</option>
            {planOptions.map((plan) => (
              <option key={plan.id} value={plan.slug}>
                {plan.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">
          <Users className="h-4 w-4" aria-hidden="true" />
          Filter
        </Button>
      </form>

      <AdminUsersTable users={rows} plans={planOptions} />
    </>
  );
}

"use client";

import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Ban,
  CheckCircle2,
  Edit3,
  History,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBand, formatDate, formatCurrencyFromCents } from "@/lib/format";

type UserRoleValue = "STUDENT" | "TEACHER" | "ADMIN";
type UserStatusValue = "ACTIVE" | "BANNED";

export type AdminPlanOption = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
};

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  role: UserRoleValue;
  status: UserStatusValue;
  createdAt: string;
  currentPlanId: string | null;
  currentPlanName: string;
  attemptsCount: number;
  aiEvaluationsCount: number;
  recentAttempts: {
    id: string;
    testTitle: string;
    status: string;
    startedAt: string;
    bandScore: number | null;
  }[];
  recentEvaluations: {
    id: string;
    overallBand: number | null;
    createdAt: string;
  }[];
};

type AdminUsersTableProps = {
  users: AdminUserRow[];
  plans: AdminPlanOption[];
};

type EditingUser = AdminUserRow & {
  planSelection: string;
  manualAccessDays: string;
};

const roleOptions: UserRoleValue[] = ["STUDENT", "TEACHER", "ADMIN"];
const statusOptions: UserStatusValue[] = ["ACTIVE", "BANNED"];
const keepPlanValue = "__KEEP__";
const removePlanValue = "__REMOVE__";

export function AdminUsersTable({ users, plans }: AdminUsersTableProps) {
  const router = useRouter();
  const [editingUser, setEditingUser] = useState<EditingUser | null>(null);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const editorTriggerRef = useRef<HTMLElement | null>(null);

  const usersById = useMemo(
    () => new Map(users.map((user) => [user.id, user])),
    [users],
  );

  function openEditor(user: AdminUserRow) {
    editorTriggerRef.current = document.activeElement as HTMLElement | null;
    setError(null);
    setEditingUser({
      ...user,
      planSelection: keepPlanValue,
      manualAccessDays: "30",
    });
  }

  useEffect(() => {
    if (!editingUser?.id) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    getFocusableElements(dialog)[0]?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setEditingUser(null);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = getFocusableElements(dialog!);
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    dialog.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      dialog.removeEventListener("keydown", handleKeyDown);
      editorTriggerRef.current?.focus();
    };
  }, [editingUser?.id]);

  async function patchUser(
    userId: string,
    payload: Record<string, unknown>,
    successMessage: string,
  ) {
    setError(null);
    const response = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(body?.error ?? "User update failed.");
    }

    setToast(successMessage);
    window.setTimeout(() => setToast(null), 3000);
    router.refresh();
  }

  function handleQuickStatus(userId: string, status: UserStatusValue) {
    startTransition(async () => {
      try {
        await patchUser(
          userId,
          { status },
          status === "BANNED" ? "User banned." : "User unbanned.",
        );
      } catch (updateError) {
        setError(
          updateError instanceof Error
            ? updateError.message
            : "User update failed.",
        );
      }
    });
  }

  function handleSave() {
    if (!editingUser) return;

    const payload: Record<string, unknown> = {
      name: editingUser.name?.trim() || null,
      role: editingUser.role,
      status: editingUser.status,
    };

    if (editingUser.planSelection !== keepPlanValue) {
      payload.planId =
        editingUser.planSelection === removePlanValue
          ? null
          : editingUser.planSelection;
      payload.manualAccessDays =
        editingUser.manualAccessDays === "NONE"
          ? null
          : Number(editingUser.manualAccessDays);
    }

    startTransition(async () => {
      try {
        await patchUser(editingUser.id, payload, "User updated.");
        setEditingUser(null);
      } catch (updateError) {
        setError(
          updateError instanceof Error
            ? updateError.message
            : "User update failed.",
        );
      }
    });
  }

  if (!users.length) {
    return (
      <div className="surface-card rounded-3xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        No users match the current filters.
      </div>
    );
  }

  return (
    <>
      {error ? (
        <div
          className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div className="surface-card overflow-x-auto rounded-3xl border">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Subscription</th>
              <th className="px-4 py-3 text-right font-medium">Attempts</th>
              <th className="px-4 py-3 text-right font-medium">AI checks</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((user) => {
              const expanded = expandedUserId === user.id;
              return (
                <Fragment key={user.id}>
                  <tr className="align-top transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">
                        {user.name ?? "Unnamed user"}
                      </p>
                      <p className="text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusPill value={user.status} />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {user.currentPlanName}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {user.attemptsCount}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {user.aiEvaluationsCount}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setExpandedUserId(expanded ? null : user.id)
                          }
                        >
                          <History className="h-4 w-4" aria-hidden="true" />
                          Details
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditor(user)}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant={
                            user.status === "BANNED"
                              ? "secondary"
                              : "destructive"
                          }
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleQuickStatus(
                              user.id,
                              user.status === "BANNED" ? "ACTIVE" : "BANNED",
                            )
                          }
                        >
                          {user.status === "BANNED" ? (
                            <CheckCircle2
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <Ban className="h-4 w-4" aria-hidden="true" />
                          )}
                          {user.status === "BANNED" ? "Unban" : "Ban"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {expanded ? (
                    <tr key={`${user.id}-details`}>
                      <td colSpan={8} className="bg-muted/30 px-4 py-4">
                        <div className="grid gap-4 lg:grid-cols-2">
                          <div className="rounded-2xl border border-border bg-card p-4">
                            <div className="mb-3 flex items-center gap-2 font-medium text-foreground">
                              <History
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                              />
                              Test history foundation
                            </div>
                            {user.recentAttempts.length ? (
                              <div className="grid gap-2">
                                {user.recentAttempts.map((attempt) => (
                                  <div
                                    key={attempt.id}
                                    className="text-sm text-muted-foreground"
                                  >
                                    <span className="font-medium text-foreground">
                                      {attempt.testTitle}
                                    </span>{" "}
                                    - {attempt.status} - Band{" "}
                                    {formatBand(attempt.bandScore)}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No attempts recorded for this user.
                              </p>
                            )}
                          </div>
                          <div className="rounded-2xl border border-border bg-card p-4">
                            <div className="mb-3 flex items-center gap-2 font-medium text-foreground">
                              <Sparkles
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                              />
                              AI usage foundation
                            </div>
                            {user.recentEvaluations.length ? (
                              <div className="grid gap-2">
                                {user.recentEvaluations.map((evaluation) => (
                                  <div
                                    key={evaluation.id}
                                    className="text-sm text-muted-foreground"
                                  >
                                    Band {formatBand(evaluation.overallBand)} -{" "}
                                    {formatDate(evaluation.createdAt)}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No AI evaluations recorded for this user.
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingUser ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-foreground/20 px-4 py-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-user-title"
        >
          <div
            ref={dialogRef}
            className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <h2
                  id="admin-edit-user-title"
                  className="text-xl font-semibold text-foreground"
                >
                  Edit user
                </h2>
                <p className="text-sm text-muted-foreground">
                  {usersById.get(editingUser.id)?.email}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setEditingUser(null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Close</span>
              </Button>
            </div>
            <div className="grid gap-4 p-5">
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Name
                <Input
                  value={editingUser.name ?? ""}
                  onChange={(event) =>
                    setEditingUser({ ...editingUser, name: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Role
                <select
                  className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={editingUser.role}
                  onChange={(event) =>
                    setEditingUser({
                      ...editingUser,
                      role: event.target.value as UserRoleValue,
                    })
                  }
                >
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Status
                <select
                  className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={editingUser.status}
                  onChange={(event) =>
                    setEditingUser({
                      ...editingUser,
                      status: event.target.value as UserStatusValue,
                    })
                  }
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Subscription
                <select
                  className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={editingUser.planSelection}
                  onChange={(event) =>
                    setEditingUser({
                      ...editingUser,
                      planSelection: event.target.value,
                    })
                  }
                >
                  <option value={keepPlanValue}>
                    Keep current plan ({editingUser.currentPlanName})
                  </option>
                  <option value={removePlanValue}>Remove manual access</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} - {formatCurrencyFromCents(plan.priceCents)}
                    </option>
                  ))}
                </select>
              </label>
              {editingUser.planSelection !== keepPlanValue &&
              editingUser.planSelection !== removePlanValue ? (
                <label className="grid gap-2 text-sm font-medium text-foreground">
                  Manual access duration
                  <select
                    className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={editingUser.manualAccessDays}
                    onChange={(event) =>
                      setEditingUser({
                        ...editingUser,
                        manualAccessDays: event.target.value,
                      })
                    }
                  >
                    <option value="30">30 days</option>
                    <option value="90">90 days</option>
                    <option value="365">1 year</option>
                    <option value="NONE">No expiry</option>
                  </select>
                </label>
              ) : null}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-border p-5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
              >
                Cancel
              </Button>
              <Button type="button" disabled={isPending} onClick={handleSave}>
                {isPending ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Save changes
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className="fixed bottom-4 right-4 z-50 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-lg"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}

function getFocusableElements(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute("hidden"));
}

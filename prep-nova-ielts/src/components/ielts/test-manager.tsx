"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import { Button } from "@/components/ui/button";
import { blankDocument, type AuthorDocument } from "@/lib/ielts/model";
import { fromLegacy, type LegacyTest } from "@/lib/ielts/legacy";
import { AuthoringEditor } from "./authoring-editor";
export function TestManager({
  tests,
  module,
  ownerId,
}: {
  tests: LegacyTest[];
  module: AuthorDocument["module"];
  ownerId: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  async function changeStatus(
    test: LegacyTest,
    status: "DRAFT" | "ARCHIVED" | "DELETE",
  ) {
    if (
      !confirm(
        status === "DELETE"
          ? `Delete ${test.title}? Tests with attempts will be archived to preserve results.`
          : `${status === "DRAFT" ? "Unpublish" : "Archive"} ${test.title}?`,
      )
    )
      return;
    try {
      const response = await fetch(
        `/api/admin/${module === "listening" ? "listening" : "reading"}/${test.id}`,
        {
          method: status === "DELETE" ? "DELETE" : "PATCH",
          headers: { "Content-Type": "application/json" },
          ...(status === "DELETE"
            ? {}
            : { body: JSON.stringify({ statusOnly: true, status }) }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setNotice("Test updated.");
      router.refresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to update the test.",
      );
    }
  }
  const [editing, setEditing] = useState<{
    document: AuthorDocument;
    testId?: string;
    updatedAt?: string;
    key: string;
  }>();
  return (
    <div className="space-y-5">
      {notice && (
        <p
          role="status"
          className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() =>
            setEditing({
              document: blankDocument(module),
              key: `new-${Date.now()}`,
            })
          }
        >
          New {module === "listening" ? "Listening" : "Reading"} test
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/tests/import-ielts">Import IELTS PDF</Link>
        </Button>
      </div>
      <div className="surface-card overflow-auto rounded-3xl border border-border">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              {["Test", "Status", "Questions", "Attempts", "Action"].map(
                (label) => (
                  <th key={label} className="px-4 py-3 font-semibold">
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {tests.map((test) => (
              <tr
                key={test.id}
                className="border-t border-border/70 transition hover:bg-muted/30"
              >
                <td className="p-3 font-medium">{test.title}</td>
                <td className="p-3">
                  {test.status === "DRAFT" &&
                  (test.authoring as { ready?: boolean } | null)?.ready ? (
                    <span className="inline-flex items-center rounded-full bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Ready (draft)
                    </span>
                  ) : (
                    <AdminStatusPill value={test.status} />
                  )}
                </td>
                <td className="p-3">
                  {test.sections.reduce((n, s) => n + s.questions.length, 0)}
                </td>
                <td className="p-3">{test._count?.attempts ?? 0}</td>
                <td className="p-3">
                  <div className="flex flex-nowrap gap-2 [&_button]:whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setEditing({
                          document: fromLegacy(test, module),
                          testId: test.id,
                          updatedAt: test.updatedAt
                            ? new Date(test.updatedAt).toISOString()
                            : undefined,
                          key: test.id,
                        })
                      }
                    >
                      Edit / preview
                    </Button>
                    {test.status === "PUBLISHED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void changeStatus(test, "DRAFT")}
                      >
                        Unpublish
                      </Button>
                    )}
                    {test.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void changeStatus(test, "ARCHIVED")}
                      >
                        Archive
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void changeStatus(test, "DELETE")}
                    >
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!tests.length && (
          <p className="p-8 text-center text-muted-foreground">
            No tests yet. Create a test or import a PDF.
          </p>
        )}
      </div>
      {editing && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Tests with attempts are saved as a new revision to preserve previous
            submissions and results.
          </p>
          <AuthoringEditor
            key={editing.key}
            initial={editing.document}
            testId={editing.testId}
            updatedAt={editing.updatedAt}
            storageKey={`ielts:${ownerId}:${editing.testId ?? `new-${module}`}`}
            onSaved={() => router.refresh()}
          />
        </div>
      )}
    </div>
  );
}

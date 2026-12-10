"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { type AuthorDocument } from "@/lib/ielts/model";
import { openPdf, extractPdf } from "@/lib/ielts/pdf-client";
import { stageImportPdf, uploadAdminFile } from "@/lib/admin-upload-client";
import { parseIeltsBlocks } from "@/lib/ielts/parser";
import {
  importFailureMessage,
  type ImportStage,
} from "@/lib/ielts/import-errors";
import { AuthoringEditor } from "./authoring-editor";
type Job = {
  id: string;
  filename: string;
  status: string;
  page: number;
  pageCount: number;
  progress: number;
  error: string | null;
  revision: number;
  testId: string | null;
};
export function ImportWorkflow({
  initialJobs,
  collections,
  ownerId,
  aiAvailable,
}: {
  initialJobs: Job[];
  collections: string[];
  ownerId: string;
  aiAvailable: boolean;
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [selected, setSelected] = useState<{
    document: AuthorDocument;
    testId?: string;
    updatedAt?: string;
  }>();
  const [module, setModule] = useState<AuthorDocument["module"]>("academic");
  async function refresh() {
    try {
      const response = await fetch("/api/admin/import-ielts");
      const body = await response.json();
      if (response.ok) setJobs(body.jobs);
    } catch {
      // A failed list refresh must not turn a successfully persisted import into a failed job.
    }
  }
  async function process(id: string, audioUrl = "") {
    let body;
    try {
      const response = await fetch(`/api/admin/import-ielts/${id}`);
      body = await response.json();
      if (!response.ok) throw new Error("Unable to load import job.");
    } catch {
      setErrors((current) => [
        ...current,
        `Import ${id}: unable to load the job. Retry when the connection is restored.`,
      ]);
      return;
    }
    let revision = body.job.revision as number;
    const metadata = body.job.document as AuthorDocument;
    let stage: ImportStage = "extraction";
    async function patch(data: object) {
      const response = await fetch(`/api/admin/import-ielts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, revision }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          body.error ||
            `Import request failed (${response.status}). Please retry.`,
        );
      revision = body.revision;
      await refresh();
    }
    try {
      await patch({ status: "extracting", error: null, progress: 1 });
      const pdf = await openPdf(`/api/admin/import-ielts/${id}/source`);
      let blocks;
      try {
        blocks = await extractPdf(pdf, id, (page, total, ocr) =>
          patch({
            status: ocr ? "ocr_processing" : "extracting",
            page,
            progress: Math.round((page / total) * 75),
          }),
        );
      } finally {
        await pdf.loadingTask.destroy();
      }
      stage = "answer_key";
      const keyResponse = await fetch(
        `/api/admin/import-ielts/${id}/source?key=1`,
      );
      if (!keyResponse.ok && keyResponse.status !== 404)
        throw new Error(
          `Unable to load the answer key (${keyResponse.status}).`,
        );
      let answerBlocks: Awaited<ReturnType<typeof extractPdf>> = [];
      if (keyResponse.ok) {
        const key = await openPdf(`/api/admin/import-ielts/${id}/source?key=1`);
        try {
          answerBlocks = await extractPdf(
            key,
            `${id}:key`,
            (page, total, ocr) =>
              patch({
                status: ocr ? "ocr_processing" : "extracting",
                progress: 75 + Math.round((page / total) * 15),
              }),
          );
        } finally {
          await key.loadingTask.destroy();
        }
      }
      stage = "structuring";
      await patch({ status: "structuring", progress: 95 });
      const document = parseIeltsBlocks(
        blocks,
        { ...metadata, importJobId: id },
        answerBlocks,
      );
      if (audioUrl)
        document.sections.forEach((s) => {
          s.audioUrl = audioUrl;
        });
      stage = "saving";
      await patch({ status: "awaiting_review", document, progress: 100 });
    } catch (error) {
      const message = importFailureMessage(error, stage);
      await patch({ status: "failed", error: message }).catch(() => undefined);
      setErrors((current) => [...current, `${body.job.filename}: ${message}`]);
    }
  }
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files = form
      .getAll("files")
      .filter((file): file is File => file instanceof File && file.size > 0);
    if (!files.length) return;
    setBusy(true);
    setErrors([]);
    const queued: string[] = [];
    let audioUrl = "";
    try {
      const audio = form.get("audio");
      if (audio instanceof File && audio.size) {
        audioUrl = await uploadAdminFile(audio, "listening-audio");
      }
      const answerKey = form.get("answerKey");
      for (const file of files) {
        try {
          const stagedPath = await stageImportPdf(file);
          let request: RequestInit;
          if (stagedPath) {
            const answerKeyPath =
              answerKey instanceof File && answerKey.size
                ? await stageImportPdf(answerKey)
                : null;
            request = {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                stagedPath,
                filename: file.name,
                answerKeyPath,
                answerKeyFilename:
                  answerKey instanceof File ? answerKey.name : undefined,
                title: form.get("title") || undefined,
                source: form.get("source") || undefined,
                collection: form.get("collection") || undefined,
                module: form.get("module") || undefined,
              }),
            };
          } else {
            const payload = new FormData();
            payload.set("file", file);
            for (const key of [
              "title",
              "source",
              "collection",
              "module",
              "answerKey",
            ]) {
              const value = form.get(key);
              if (value) payload.set(key, value);
            }
            request = { method: "POST", body: payload };
          }
          const response = await fetch("/api/admin/import-ielts", request);
          const body = await response.json();
          if (!response.ok) throw new Error(body.error);
          queued.push(body.job.id);
        } catch (error) {
          setErrors((current) => [
            ...current,
            `${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`,
          ]);
        }
      }
      await refresh();
      for (const id of queued) await process(id, audioUrl);
    } catch (error) {
      setErrors((current) => [
        ...current,
        error instanceof Error ? error.message : "Upload failed.",
      ]);
    } finally {
      setBusy(false);
      await refresh();
    }
  }
  async function review(job: Job) {
    try {
      const response = await fetch(`/api/admin/import-ielts/${job.id}`);
      const body = await response.json();
      if (!response.ok || !body.job?.document)
        throw new Error("Unable to load draft.");
      setSelected({ document: { ...body.job.document, importJobId: job.id } });
    } catch {
      setErrors((current) => [
        ...current,
        `${job.filename}: unable to load draft. Please retry.`,
      ]);
    }
  }
  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[
          "1 · Upload",
          "2 · Extract",
          "3 · Review and correct",
          "4 · Preview and save",
        ].map((step) => (
          <li
            key={step}
            className="rounded-2xl border border-violet-500/20 bg-violet-500/5 px-4 py-3 font-semibold text-foreground"
          >
            {step}
          </li>
        ))}
      </ol>
      {selected ? (
        <>
          <Button
            variant="outline"
            onClick={() => {
              if (
                confirm(
                  "Return to the queue? Save your test first; browser recovery retains edits.",
                )
              )
                setSelected(undefined);
            }}
          >
            Return to queue
          </Button>
          <AuthoringEditor
            key={selected.document.importJobId}
            initial={selected.document}
            aiAvailable={aiAvailable}
            storageKey={`ielts:${ownerId}:${selected.document.importJobId}`}
            onSaved={() => void refresh()}
          />
        </>
      ) : (
        <>
          <form
            onSubmit={(event) => void upload(event)}
            className="surface-card grid gap-4 rounded-3xl border border-border p-5 sm:grid-cols-2 sm:p-6"
          >
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              IELTS PDFs
              <input
                type="file"
                name="files"
                required
                accept="application/pdf,.pdf"
                multiple
                disabled={busy}
                className="rounded-xl border border-dashed border-border bg-card p-2 text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary/15"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Optional answer-key PDF
              <input
                type="file"
                name="answerKey"
                accept="application/pdf,.pdf"
                disabled={busy}
                className="rounded-xl border border-dashed border-border bg-card p-2 text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary/15"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Module
              <select
                name="module"
                value={module}
                onChange={(e) => setModule(e.target.value as typeof module)}
                className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
              >
                <option value="academic">Academic Reading</option>
                <option value="general">General Training Reading</option>
                <option value="listening">Listening</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Title (defaults to each filename)
              <input
                name="title"
                className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Source
              <input
                name="source"
                className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Collection
              <select
                name="collection"
                className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
              >
                <option value="">No collection</option>
                {collections.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {module === "listening" && (
              <label className="grid gap-1.5 text-sm font-semibold text-foreground">
                Optional MP3
                <input
                  type="file"
                  name="audio"
                  accept="audio/mpeg,.mp3"
                  className="rounded-xl border border-dashed border-border bg-card p-2 text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary/15"
                />
              </label>
            )}
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Up to 20 MB and 150 pages per PDF. Each PDF becomes a separate
              draft. Keep this page open during extraction; interrupted jobs can
              be retried. Scanned pages use local English OCR.
            </p>
            <Button disabled={busy || !hydrated} type="submit">
              {busy ? "Processing queue…" : "Upload and extract"}
            </Button>
          </form>
          {errors.length > 0 && (
            <ul
              role="alert"
              className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300"
            >
              {errors.map((error, i) => (
                <li key={i}>{error}</li>
              ))}
            </ul>
          )}
          <div className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="surface-card grid items-center gap-3 rounded-3xl border border-border p-4 sm:grid-cols-[1fr_auto] sm:p-5"
              >
                <div className="grid gap-1.5">
                  <p className="font-semibold text-foreground">
                    {job.filename}
                  </p>
                  <p className="text-sm capitalize text-muted-foreground">
                    {job.status.replaceAll("_", " ")} · Page {job.page}/
                    {job.pageCount} · {job.progress}%
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={job.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${job.filename} progress`}
                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${
                        job.status === "completed"
                          ? "bg-emerald-500"
                          : job.error
                            ? "bg-rose-500"
                            : "bg-primary"
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, job.progress))}%`,
                      }}
                    />
                  </div>
                  {job.error && (
                    <p className="text-sm text-rose-700 dark:text-rose-300">
                      {job.error}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.status === "completed" ? (
                    <Button asChild variant="outline">
                      <a href="/admin/tests">Open saved test</a>
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => void review(job)}
                      >
                        Review
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            job.status === "awaiting_review" &&
                            !confirm(
                              "Re-extract and replace this import draft? Saved tests are preserved.",
                            )
                          )
                            return;
                          setBusy(true);
                          try {
                            await process(job.id);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Retry extraction
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {!jobs.length && (
              <p className="rounded-3xl border border-dashed border-border p-8 text-center text-muted-foreground">
                No imports yet. Upload your first PDF above.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

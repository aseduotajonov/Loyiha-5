"use client";

import { useRef, useState, useTransition } from "react";
import {
  Edit3,
  ExternalLink,
  Eye,
  FileImage,
  PenLine,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { ArticleBody } from "@/components/articles/article-body";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  articleCategories,
  articleLicenseOptions,
  articleSkillOptions,
  type ArticleSkillValue,
} from "@/constants/articles";
import { estimateReadingMinutes } from "@/lib/article-format";

type ArticleStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type AdminArticleRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  skill: ArticleSkillValue | null;
  coverImageUrl: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  license: string | null;
  readingMinutes: number;
  status: ArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
  authorName: string | null;
};

type ArticleForm = {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: string;
  skill: ArticleSkillValue | "";
  coverImageUrl: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  status: ArticleStatus;
};

type FieldErrors = Partial<Record<keyof ArticleForm, string[]>>;

const emptyForm = (): ArticleForm => ({
  title: "",
  slug: "",
  excerpt: "",
  body: "",
  category: articleCategories[0],
  skill: "",
  coverImageUrl: "",
  sourceName: "",
  sourceUrl: "",
  license: articleLicenseOptions[0],
  status: "DRAFT",
});

const statusStyles: Record<ArticleStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  PUBLISHED: "bg-success-subtle text-success",
  ARCHIVED: "bg-warning-subtle text-warning",
};

const selectClass =
  "h-10 rounded-md border border-input bg-background px-3 text-sm";
const textareaClass =
  "rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AdminArticleManager({
  initialArticles,
}: {
  initialArticles: AdminArticleRow[];
}) {
  const [articles, setArticles] = useState(initialArticles);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ArticleForm>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [preview, setPreview] = useState(false);
  const [isPending, startTransition] = useTransition();
  const editorRef = useRef<HTMLDivElement>(null);

  const categories = articleCategories.includes(form.category as never)
    ? articleCategories
    : [...articleCategories, form.category];

  function update<K extends keyof ArticleForm>(key: K, value: ArticleForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function focusEditor() {
    requestAnimationFrame(() =>
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  function startNew() {
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setMessage(null);
    setPreview(false);
    focusEditor();
  }

  function startEdit(article: AdminArticleRow) {
    setEditingId(article.id);
    setForm({
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      body: article.body,
      category: article.category,
      skill: article.skill ?? "",
      coverImageUrl: article.coverImageUrl ?? "",
      sourceName: article.sourceName ?? "",
      sourceUrl: article.sourceUrl ?? "",
      license: article.license ?? "",
      status: article.status,
    });
    setErrors({});
    setMessage(null);
    setPreview(false);
    focusEditor();
  }

  async function refresh() {
    const response = await fetch("/api/admin/articles", { cache: "no-store" });
    const body = (await response.json().catch(() => null)) as {
      articles?: Array<
        Omit<AdminArticleRow, "authorName"> & {
          author: { name: string | null } | null;
        }
      >;
    } | null;
    if (body?.articles) {
      setArticles(
        body.articles.map(({ author, ...article }) => ({
          ...article,
          authorName: author?.name ?? null,
        })),
      );
    }
  }

  function save(statusOverride?: ArticleStatus) {
    const payload = { ...form, status: statusOverride ?? form.status };
    startTransition(async () => {
      setMessage(null);
      const response = await fetch(
        editingId ? `/api/admin/articles/${editingId}` : "/api/admin/articles",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        issues?: FieldErrors;
        article?: { id: string; slug: string; status: ArticleStatus };
      } | null;

      if (!response.ok || !body?.article) {
        setErrors(body?.issues ?? {});
        setMessage({
          tone: "error",
          text: body?.error ?? "Unable to save the article.",
        });
        return;
      }

      setEditingId(body.article.id);
      setForm((current) => ({
        ...current,
        slug: body.article!.slug,
        status: body.article!.status,
      }));
      setErrors({});
      await refresh();
      setMessage({
        tone: "ok",
        text:
          body.article.status === "PUBLISHED"
            ? "Saved and published. Learners can read it now."
            : "Saved as a draft.",
      });
    });
  }

  function setStatus(article: AdminArticleRow, status: ArticleStatus) {
    startTransition(async () => {
      const response = await fetch(`/api/admin/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status }),
      });
      if (!response.ok) {
        setMessage({
          tone: "error",
          text: "Unable to change the article status.",
        });
        return;
      }
      if (editingId === article.id) update("status", status);
      await refresh();
    });
  }

  function remove(article: AdminArticleRow) {
    if (!window.confirm(`Delete "${article.title}"? This cannot be undone.`))
      return;
    startTransition(async () => {
      const response = await fetch(`/api/admin/articles/${article.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setMessage({ tone: "error", text: "Unable to delete the article." });
        return;
      }
      if (editingId === article.id) startNew();
      await refresh();
    });
  }

  function uploadCover(file: File | null) {
    if (!file) return;
    startTransition(async () => {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch("/api/admin/articles/upload", {
        method: "POST",
        body: data,
      });
      const body = (await response.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!response.ok || !body?.url) {
        setMessage({
          tone: "error",
          text: body?.error ?? "Unable to upload the image.",
        });
        return;
      }
      update("coverImageUrl", body.url);
      setMessage({ tone: "ok", text: "Cover image uploaded." });
    });
  }

  const readingMinutes = form.body.trim()
    ? estimateReadingMinutes(form.body)
    : 0;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Articles</CardTitle>
            <CardDescription>
              {articles.length
                ? `${articles.length} article${articles.length === 1 ? "" : "s"} · ${articles.filter((a) => a.status === "PUBLISHED").length} published`
                : "Write IELTS guides and reading pieces for the learner Articles page."}
            </CardDescription>
          </div>
          <Button type="button" onClick={startNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New article
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {articles.length ? (
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 font-semibold">Article</th>
                  <th className="px-3 py-3 font-semibold">Category</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Read time</th>
                  <th className="px-3 py-3 font-semibold">Updated</th>
                  <th className="px-3 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {articles.map((article) => (
                  <tr
                    key={article.id}
                    className={
                      editingId === article.id ? "bg-primary-subtle/50" : ""
                    }
                  >
                    <td className="max-w-[22rem] px-3 py-3">
                      <p className="truncate font-medium text-foreground">
                        {article.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        /articles/{article.slug}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{article.category}</p>
                      <p className="text-xs text-muted-foreground">
                        {articleSkillOptions.find(
                          (option) => option.value === article.skill,
                        )?.label ?? "All skills"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[article.status]}`}
                      >
                        {article.status.charAt(0) +
                          article.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="px-3 py-3">{article.readingMinutes} min</td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {formatDate(article.updatedAt)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(article)}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            setStatus(
                              article,
                              article.status === "PUBLISHED"
                                ? "DRAFT"
                                : "PUBLISHED",
                            )
                          }
                        >
                          {article.status === "PUBLISHED"
                            ? "Unpublish"
                            : "Publish"}
                        </Button>
                        {article.status === "PUBLISHED" ? (
                          <Button asChild size="sm" variant="outline">
                            <a
                              href={`/articles/${article.slug}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <ExternalLink
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              View
                            </a>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() => remove(article)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
              No articles yet. Use “New article” to write the first one.
            </div>
          )}
        </CardContent>
      </Card>

      <div ref={editorRef} className="scroll-mt-6">
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>
                {editingId ? "Edit article" : "New article"}
              </CardTitle>
              <CardDescription>
                {readingMinutes ? `About ${readingMinutes} min read · ` : ""}
                Drafts stay hidden from learners until you publish.
              </CardDescription>
            </div>
            <div
              className="inline-flex rounded-lg border border-border p-1"
              role="tablist"
              aria-label="Editor mode"
            >
              <ModeButton
                active={!preview}
                onClick={() => setPreview(false)}
                icon={<PenLine className="h-4 w-4" />}
              >
                Write
              </ModeButton>
              <ModeButton
                active={preview}
                onClick={() => setPreview(true)}
                icon={<Eye className="h-4 w-4" />}
              >
                Preview
              </ModeButton>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="grid content-start gap-5">
                {preview ? (
                  <ArticlePreview form={form} readingMinutes={readingMinutes} />
                ) : (
                  <>
                    <Field label="Title" error={errors.title}>
                      <Input
                        value={form.title}
                        onChange={(event) =>
                          update("title", event.target.value)
                        }
                        placeholder="How to manage time in IELTS Reading"
                      />
                    </Field>
                    <Field
                      label="Summary"
                      hint={`${form.excerpt.length}/300 · shown on the article card`}
                      error={errors.excerpt}
                    >
                      <textarea
                        className={`${textareaClass} min-h-20`}
                        maxLength={300}
                        value={form.excerpt}
                        onChange={(event) =>
                          update("excerpt", event.target.value)
                        }
                      />
                    </Field>
                    <Field label="Article body" error={errors.body}>
                      <textarea
                        className={`${textareaClass} min-h-[28rem] font-mono text-[13px]`}
                        value={form.body}
                        onChange={(event) => update("body", event.target.value)}
                        placeholder={
                          "## First heading\n\nWrite a paragraph here.\n\n- A list item\n- Another item"
                        }
                      />
                    </Field>
                    <FormattingHelp />
                  </>
                )}
              </div>

              <aside className="grid content-start gap-4 rounded-xl border border-border bg-muted/30 p-4">
                <Field label="Status">
                  <select
                    className={selectClass}
                    value={form.status}
                    onChange={(event) =>
                      update("status", event.target.value as ArticleStatus)
                    }
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </Field>
                <Field label="Category" error={errors.category}>
                  <select
                    className={selectClass}
                    value={form.category}
                    onChange={(event) => update("category", event.target.value)}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Skill">
                  <select
                    className={selectClass}
                    value={form.skill}
                    onChange={(event) =>
                      update(
                        "skill",
                        event.target.value as ArticleForm["skill"],
                      )
                    }
                  >
                    <option value="">All skills</option>
                    {articleSkillOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="URL slug"
                  hint="Leave empty to create it from the title."
                  error={errors.slug}
                >
                  <Input
                    value={form.slug}
                    onChange={(event) => update("slug", event.target.value)}
                    placeholder="ielts-reading-time-management"
                  />
                </Field>

                <div className="grid gap-2">
                  <Field label="Cover image" error={errors.coverImageUrl}>
                    <Input
                      value={form.coverImageUrl}
                      onChange={(event) =>
                        update("coverImageUrl", event.target.value)
                      }
                      placeholder="https://… or upload"
                    />
                  </Field>
                  <label className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium hover:bg-muted">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Upload image
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => {
                        uploadCover(event.target.files?.[0] ?? null);
                        event.target.value = "";
                      }}
                    />
                  </label>
                  {form.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.coverImageUrl}
                      alt="Cover preview"
                      className="aspect-[16/9] w-full rounded-md border border-border object-cover"
                    />
                  ) : (
                    <div className="grid aspect-[16/9] place-items-center rounded-md border border-dashed border-border text-muted-foreground">
                      <FileImage className="h-6 w-6" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="grid gap-3 border-t border-border pt-4">
                  <p className="text-sm font-semibold text-foreground">
                    Source & licence
                  </p>
                  <p className="-mt-2 text-xs leading-5 text-muted-foreground">
                    Fill in when the text comes from another publisher, e.g. The
                    Conversation (CC BY-ND).
                  </p>
                  <Field label="Licence">
                    <select
                      className={selectClass}
                      value={form.license}
                      onChange={(event) =>
                        update("license", event.target.value)
                      }
                    >
                      <option value="">Not specified</option>
                      {articleLicenseOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Original publisher" error={errors.sourceName}>
                    <Input
                      value={form.sourceName}
                      onChange={(event) =>
                        update("sourceName", event.target.value)
                      }
                      placeholder="The Conversation"
                    />
                  </Field>
                  <Field label="Original link" error={errors.sourceUrl}>
                    <Input
                      value={form.sourceUrl}
                      onChange={(event) =>
                        update("sourceUrl", event.target.value)
                      }
                      placeholder="https://"
                    />
                  </Field>
                </div>
              </aside>
            </div>

            {message ? (
              <div
                role={message.tone === "error" ? "alert" : "status"}
                className={`mt-5 rounded-md border px-3 py-2 text-sm ${message.tone === "error" ? "border-destructive/30 bg-destructive-subtle text-destructive" : "border-success/30 bg-success-subtle text-success"}`}
              >
                {message.text}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
              <Button type="button" disabled={isPending} onClick={() => save()}>
                <Save className="h-4 w-4" aria-hidden="true" />
                {isPending ? "Saving…" : "Save"}
              </Button>
              {form.status !== "PUBLISHED" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => save("PUBLISHED")}
                >
                  Save & publish
                </Button>
              ) : null}
              <Button type="button" variant="ghost" onClick={startNew}>
                {editingId ? "Close editor" : "Clear form"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ArticlePreview({
  form,
  readingMinutes,
}: {
  form: ArticleForm;
  readingMinutes: number;
}) {
  if (!form.title && !form.body) {
    return (
      <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        Nothing to preview yet. Add a title and body first.
      </div>
    );
  }
  return (
    <article className="rounded-xl border border-border bg-card p-6 sm:p-8">
      {form.coverImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={form.coverImageUrl}
          alt=""
          className="mb-6 aspect-[16/9] w-full rounded-xl object-cover"
        />
      ) : null}
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
        {form.category}
        {readingMinutes ? ` · ${readingMinutes} min read` : ""}
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        {form.title || "Untitled article"}
      </h1>
      {form.excerpt ? (
        <p className="mt-3 text-lg leading-7 text-muted-foreground">
          {form.excerpt}
        </p>
      ) : null}
      <ArticleBody body={form.body} className="mt-6" />
    </article>
  );
}

function FormattingHelp() {
  const rows: Array<[string, string]> = [
    ["## Heading", "Section heading"],
    ["### Subheading", "Smaller heading"],
    ["**bold**  *italic*", "Emphasis"],
    ["- item  or  1. item", "Lists"],
    ["> text", "Highlighted tip"],
    ["[text](https://…)", "Link"],
    ["![caption](/uploads/…)", "Image on its own line"],
  ];
  return (
    <details className="rounded-md border border-border bg-muted/30 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium text-foreground">
        Formatting guide
      </summary>
      <p className="mt-2 text-xs text-muted-foreground">
        Leave an empty line between paragraphs.
      </p>
      <dl className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {rows.map(([syntax, meaning]) => (
          <div key={syntax} className="flex items-center gap-3">
            <dt>
              <code className="rounded bg-card px-1.5 py-0.5 text-xs text-foreground ring-1 ring-border">
                {syntax}
              </code>
            </dt>
            <dd className="text-xs text-muted-foreground">{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function ModeButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition ${active ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
    >
      {icon}
      {children}
    </button>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string[];
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground">
      <span>{label}</span>
      {children}
      {error?.length ? (
        <span className="text-xs font-normal text-destructive">{error[0]}</span>
      ) : hint ? (
        <span className="text-xs font-normal text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

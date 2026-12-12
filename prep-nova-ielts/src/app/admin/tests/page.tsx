import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FileAudio,
  FileText,
  FileUp,
  Mic2,
  PenLine,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";

export const metadata: Metadata = { title: "Admin · Tests" };

const destinations = [
  {
    href: "/admin/reading",
    title: "Reading",
    description: "Create, edit and publish passages and question groups.",
    icon: FileText,
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  {
    href: "/admin/listening",
    title: "Listening",
    description: "Upload audio, build parts and publish tests.",
    icon: FileAudio,
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  {
    href: "/admin/writing",
    title: "Writing",
    description: "Manage Task 1 and Task 2 prompts and model answers.",
    icon: PenLine,
    className: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
  {
    href: "/admin/speaking",
    title: "Speaking",
    description: "Part 1 questions, Part 2 cue cards and Part 3 discussions.",
    icon: Mic2,
    className: "bg-pink-500/10 text-pink-700 dark:text-pink-300",
  },
] as const;

export default function AdminTestsPage() {
  return (
    <>
      <AdminPageHeader
        title="Test management"
        description="Create content by hand or import an IELTS PDF, review the draft, then publish."
        eyebrow="Content"
        action={
          <Link
            href="/admin/tests/import-ielts"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff]"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            Import IELTS PDF
          </Link>
        }
      />
      <section
        className="grid gap-4 sm:grid-cols-2"
        aria-label="Content editors"
      >
        {destinations.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="glass-card-interactive group flex items-start gap-4 rounded-3xl border p-5 sm:p-6"
          >
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${item.className}`}
            >
              <item.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-foreground">
                {item.title}
              </span>
              <span className="mt-1 block text-sm leading-6 text-muted-foreground">
                {item.description}
              </span>
            </span>
            <ArrowRight
              className="mt-1 h-5 w-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        ))}
      </section>
    </>
  );
}

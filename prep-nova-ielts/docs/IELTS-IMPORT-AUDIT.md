# IELTS authoring audit — 2026-09-21

## Verified architecture and data flow

Next.js 16 App Router / React 19; NextAuth JWT sessions recheck active user roles in PostgreSQL; Prisma 7 with the pg adapter; Zod 4. The admin layout requires ADMIN; individual mutation routes independently check ADMIN and request origin. Reading and Listening each have a manager, validation schema, API, service, and student runner. Test -> TestSection -> Question -> QuestionOption is shared. ReadingPassage and ListeningAudio are separate section assets. AttemptAnswer and TestResult store submissions and scores. Student page adapters explicitly omit answer keys before passing data to client components. Mock/diagnostic scoring is a separate path.

Admin managers -> Zod API validation -> reading/listening service -> Prisma -> published-only student loader -> runner -> authenticated attempt API -> server answer comparison -> AttemptAnswer, TestResult and MistakeItem.

## Reuse and preserve

Keep the existing admin shell/routes, UI controls, authentication and origin checks, storage adapter, Reading/Listening runners (including audio preflight), attempt autosave, old question enums, pipe-separated accepted answers, result/review pages, mock tests, analytics and all existing data. Reuse current tags for collections; there is no Category/Collection model. No queue or PDF/OCR library was installed.

## Problems

- Both services delete every section on edit, cascading to questions and historical answers. Do not carry this behavior into the new editor. Existing tests with attempts need immutable question content or revision copies.
- The managers repeat question/option authoring controls; no authoring recovery, undo, reorder, student preview or source tracking.
- Strict three/four-section validation rejects incomplete drafts and missing answer keys.
- Only one multiple-choice selection is supported; no structured word/count restrictions.
- Tables are flattened prompts. Rich media types are deliberately blocked by validation, publication checks, loaders and runners.
- `/admin/tests` is a placeholder, while working manual editors live at `/admin/reading` and `/admin/listening`.
- Admin queries are unpaginated. Imported content has no provenance or uncertainty model.

## Safe cleanup

Replace the tests-page placeholder with links into the existing editor and importer. Consolidate the two manual authoring bodies into a shared editor with legacy adapters; retain the two existing manager exports/routes. `AdminSectionPlaceholder` remains referenced by settings and analytics, so must stay. No database columns or existing rows may be removed. Unrelated working-tree changes are outside this task.

## Additive schema / implementation plan

Add optional Test authoring metadata, section group layouts, question scoring metadata, and ImportJob (private PDF bytes, hash, progress, extracted positioned blocks, editable draft, errors and revision). Null defaults preserve legacy records. Use existing database question types with metadata distinguishing multiple choice cardinality and matching paragraphs.

Use browser PDF.js workers page-by-page and local Tesseract workers only for pages with insufficient text. Persist queue state and source files on the server; retry interrupted work from the source. Keep extracted blocks for manual recovery and source highlighting. No LLM dependency. Keep processing UI responsive and independent file failures isolated.

Use a shared authoring editor in current Reading/Listening pages and import review. Store shared instructions/options and interactive layouts once per group. Validate publication server-side, preserve incomplete drafts, and offer student preview. Extend current runners with shared structured group rendering while retaining legacy display. Enforce structured restrictions only for new metadata so legacy scoring stays compatible.

Add synthetic fixtures and parser/scoring/security/compatibility tests, verify the additive migration against the local database, then run typecheck, lint, unit tests and production compilation. Report deployment configuration failures separately from compilation failures.

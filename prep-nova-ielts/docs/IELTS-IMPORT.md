# IELTS PDF import and authoring

## Use

Open **Admin → Tests → Import IELTS PDF** (`/admin/tests/import-ielts`), or use the import button beside manual creation in Reading / Listening. Select Academic Reading, General Training Reading or Listening, choose PDFs, optionally attach one answer-key PDF and Listening audio, and enter title/source/collection. Each main PDF is an independent queued import. Existing test tags supply collection choices.

Keep the importer tab open while extraction runs. PDF.js extracts positioned lines in a worker; Tesseract processes only pages with insufficient selectable text. Both use locally served assets and make no LLM calls. OCR pages are listed in review. A failed file does not stop later files. Reopen the queue to retry interrupted jobs from their stored source.

Choose **Review** to open the same editor used by the existing Reading and Listening pages. Select a question to highlight its source. Clear source selection to navigate freely. Crop a map/diagram region in the PDF pane, select its question group, then capture the region as the diagram image. Extracted blocks remain available for correction, discard, merge, split and rebuild; rebuilding replaces structured fields and supports Undo.

The IELTS structuring pass now retains detected question ranges and links each question and group to its extracted PDF blocks. It keeps multi-page groups together, treats numbered summary/form/note gaps as shared interactive content, keeps matching candidate lists at group level, and recognizes a question number printed on its own line. Group ranges are checked for missing or extra questions. Unclassified group content remains an **unknown** source block until an admin classifies or discards it; publication validation rejects remaining unknown blocks. Repeated page furniture is marked as discarded but stays recoverable.

The review header counts passages or sections, groups, questions, missing and duplicate numbers, tables, maps/plans, diagrams, unknown blocks, and low-confidence groups. Detection confidence is a heuristic score for triage, not a probability of correctness. Clicking a PDF text block jumps to its linked question or group, or to the editable source block when no semantic link exists. Admins can adjust question ranges and move a group with its questions to another passage or Listening section.

When `OPENAI_API_KEY` is configured, low-confidence groups offer **Suggest structure with AI**. The server sends only that group's linked text blocks (at most 60 blocks and 8,000 characters) through the Responses API with a strict JSON schema; the PDF and answer key are not sent. The suggestion is read-only until an admin inspects it and selects **Apply suggestion**. Applying it updates the group type, instructions and shared candidates, then requires review again. No AI call runs during ordinary import, and no answer is generated.

Configure shared instructions, options and answer restrictions at group level. Accepted alternatives use `|`; multiple-choice sets use commas, such as `A,C`. No alternative answers are invented. Continuous text uses `[[12]]` for an input or `[[12:20]]` to specify width. Table cells and flowchart boxes use the same notation. Diagram positions and dimensions are percentages; select boxes to drag or edit their dimensions.

Review the inline warnings, verify each group's type/layout, and confirm source-page review. **Preview as Student** uses the existing Reading/Listening runners with persistence and submission disabled, inside a true desktop/mobile viewport. **Save as Draft** accepts incomplete content. An import's first saved test is always DRAFT, even if a caller requests publication. **Mark as Ready** records readiness while keeping DRAFT status. **Publish** validates on the server and rejects critical issues. The status-only legacy APIs also enforce imported-document validation.

Authoring changes have debounced browser recovery, an explicit Restore control, undo/redo, and unsaved-navigation warnings. Save as Draft writes to PostgreSQL; browser recovery is local to this browser, not a cross-device server autosave. Import sources, extraction results, queue status and explicit saved drafts persist on the server.

## Compatibility and data preservation

The original Test, TestSection, ReadingPassage, ListeningAudio, Question, QuestionOption, AttemptAnswer and TestResult models remain. Existing null-metadata tests continue through the original display and scoring paths. The shared editor adapts old content, accepted alternatives, options, difficulty, points, transcripts, tags and audio timestamps. Rich-media legacy tests still need verified layouts before publication.

Editing a test with attempts creates a **new draft revision**, preserving the original test and its submissions. Editing a full/diagnostic test in a skill editor also creates a section-test copy. Deleting a test with attempts archives it instead. Tests without attempts may replace their section tree transactionally. Concurrent authoring saves use an updated-at check and a serializable transaction; import progress uses a revision check.

Student page adapters whitelist public group/layout/question fields. Accepted answers, private scoring metadata, source blocks and source PDFs are not included in student payloads. Display restrictions remain visible to students. General Training uses separate indicative band thresholds; new authored tests shorter than 40 questions display raw scores without inventing a full-test band. Legacy tests retain their original scoring behavior.

## Migration and setup

`prisma/migrations/20260921090000_ielts_import/migration.sql` adds nullable authoring JSON to Test, group JSON to TestSection, scoring JSON to Question, optional audio start/end timestamps, and ImportJob. The job stores protected original/answer PDF bytes, SHA-256 deduplication hashes, ownership, progress, editable extraction document and revision. Existing columns and records are not removed; legacy rows need no backfill.

Run:

```sh
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prepare:ielts
npm run dev
```

`predev:web` and `prebuild` prepare PDF.js, OCR worker/WASM and English language assets under `public/ielts-vendor/`. That generated directory is ignored; package-lock pins its inputs. The local migration was applied during implementation. Deployments must apply the migration and generate assets too. PDFs are private database blobs rather than public uploads; extracted diagram images and audio use the existing storage provider.

## Files and safe cleanup

| Files                                                                                                                        | Change                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `prisma/schema.prisma`, new migration                                                                                        | Additive import/authoring fields and jobs.                                                                                                             |
| `src/lib/ielts/model.ts`                                                                                                     | Validated authoring structures, question kinds, source coordinates, interactive layouts.                                                               |
| `src/lib/ielts/parser.ts`, `pdf-client.ts`                                                                                   | Positioned extraction, conservative column ordering, furniture removal, selective OCR, IELTS rules and answer-key matching.                            |
| `src/lib/ielts/answers.ts`, `bands.ts`, `validation.ts`                                                                      | Structured scoring restrictions, General Training bands and publication warnings.                                                                      |
| `src/lib/ielts/legacy.ts`, `editing.ts`, `student.ts`, `service.ts`                                                          | Legacy adapters, safe copy/numbering operations, student field whitelists, transactional authoring/revision saves.                                     |
| `src/lib/ielts/admin-auth.ts`, `pdf-upload.ts`, `request-body.ts`                                                            | Server role/origin checks, signatures/names/size limits and bounded request reads.                                                                     |
| `src/app/api/admin/import-ielts/route.ts`, `[id]/route.ts`, `[id]/source/route.ts`                                           | Private persistent import jobs, deduplication, optimistic progress updates and authorized source delivery.                                             |
| `src/app/api/admin/tests/authoring/route.ts`                                                                                 | Shared validated draft/ready/publish API.                                                                                                              |
| `src/components/ielts/authoring-editor.tsx`, `test-manager.tsx`, `import-workflow.tsx`                                       | Existing-panel integration, common authoring UI, review and queue.                                                                                     |
| `src/components/ielts/layout-editor.tsx`, `options-editor.tsx`, `source-viewer.tsx`                                          | Interactive layout editing, option editing and PDF navigation/highlighting/cropping.                                                                   |
| `src/components/ielts/group-renderer.tsx`, `flowchart-view.tsx`, `student-preview.tsx`                                       | Shared semantic tables, inline blanks, SVG connectors, responsive diagrams and exact runner preview.                                                   |
| `src/hooks/use-authoring-history.ts`                                                                                         | Debounced local recovery, undo/redo and unsaved-change protection.                                                                                     |
| `src/app/admin/tests/page.tsx`, `tests/import-ielts/page.tsx`, `reading/page.tsx`, `listening/page.tsx`                      | Replace the tests placeholder, add importer, preserve existing routes and paginate test lists.                                                         |
| `src/components/reading/admin-reading-manager.tsx`, `src/components/listening/admin-listening-manager.tsx`                   | Replace duplicated authoring bodies with thin adapters to the shared editor.                                                                           |
| `src/components/reading/reading-test-runner.tsx`, `src/components/listening/listening-test-runner.tsx`                       | Render authored groups using shared components; add safe preview and audio bounds.                                                                     |
| `src/app/tests/reading/[id]/page.tsx`, `src/app/tests/listening/[id]/page.tsx`                                               | Whitelisted public metadata for the current student runners.                                                                                           |
| `src/lib/reading.ts`, `src/lib/listening.ts`, `src/lib/learner-library.ts`                                                   | Preserve old scoring, apply authored restrictions, protect historical attempts, validate publication and allow verified rich layouts in learner lists. |
| `src/app/api/admin/listening/upload/route.ts`                                                                                | Check audio magic bytes as well as MIME/size.                                                                                                          |
| `scripts/prepare-ielts-assets.mjs`, `package.json`, `package-lock.json`, `next.config.ts`, `eslint.config.mjs`, `.gitignore` | Dependencies, asset preparation, PDF.js server externalization and generated-asset exclusions.                                                         |
| `src/lib/ielts/ielts.test.tsx`, `scripts/qa-ielts-import.ts`                                                                 | Synthetic unit and authenticated browser/API/database regression checks.                                                                               |

The tests-page placeholder and duplicate editor bodies were replaced. `AdminSectionPlaceholder` remains because analytics/settings still use it. No uncertain component or database column was deleted. Unrelated pre-existing dashboard changes were left intact.

## Verification and operational limits

Run `npm run test:unit`, `npm run typecheck`, `npm run lint`, and `npm run qa:ielts` with the local web/database stack running. Browser QA uses Edge by default; override `QA_BROWSER_PATH` and `QA_BASE_URL` as needed. It creates isolated fixture users/tests and verifies that existing attempt/answer/result counts are unchanged after cleanup. Fixtures are synthetic and contain no commercial test content.

Verified locally: all 52 unit tests passed, type-checking passed, and lint passed with one pre-existing unused-variable warning in `scripts/qa-dashboard-browser.mjs`. Authenticated Edge QA passed actual PDF extraction/answer matching, scanned-page OCR, failed-file isolation, duplicate detection, admin/source authorization, editor recovery and undo/redo, responsive preview, draft visibility, publication, Reading/Listening server scoring, and revision preservation. After fixture cleanup the original counts remained 13 tests, 5 attempts, 4 answers and 1 result. `npx next build --webpack` passed production compilation, TypeScript and generation of all 53 static pages. The normal `npm run build` remains blocked by the existing production environment gate described below.

PDF layouts vary. Complex tables, unusual columns, image placement, fragmented fonts, and OCR output require source review. Tables and flowcharts are reconstructed conservatively; diagrams require manual cropping/placement confirmation. A structurally valid PDF cannot reliably reveal a page removed before it was uploaded, so numbering/count warnings and the source-page review remain necessary. PDFs are limited to 20 MB/150 pages, answer keys to 50 pages, English OCR only. AI suggestions depend on the configured API key and have not been used to validate imported answers.

Processing runs in the admin browser, not an unattended server worker. Closing the tab interrupts extraction; the persistent job can be retried, but page-level extraction checkpoints are not resumed. Recovery edits are local until Save as Draft. The queue currently shows the latest 50 jobs. Full mock/diagnostic authoring remains outside the importer; their original runners and data are retained.

The production deployment gate requires HTTPS URLs, Supabase durable upload storage, billing/email configuration and legal/support metadata. Local development settings do not meet that gate. `next build --webpack` can separately verify production compilation without falsifying deployment credentials.

### Local Windows database encoding repair

A real 17-page import exposed an existing Windows-1251 database: extraction completed, but PostgreSQL rejected the Unicode cross mark when saving the draft. On 2026-09-21 the local database was copied into a UTF-8 database, verifying every row in all 34 tables (1,410 rows), then switched back to the original database name. The unchanged original is retained as `prepnova_ielts_win1251_backup_20260921`; no connection-string change was needed. `scripts/start-db.ts` now explicitly initializes UTF-8 and creates databases from `template0`, avoiding inherited Windows code pages. See [PostgreSQL database creation and encoding](https://www.postgresql.org/docs/17/sql-createdatabase.html).

Import failures now identify the failing stage and preserve validation/server details instead of labelling every failure as a damaged PDF. Database save errors return JSON, including an explicit UTF-8 configuration message for encoding failures. Regression checks cover Unicode symbols and an authenticated save/reload through the import API.

After the repair, the original import's 806 extracted blocks were saved through the API and its Review screen opened successfully. All 53 unit tests, lint for changed files, the optimized Next.js build (including TypeScript), and authenticated browser QA passed. OCR/parser warnings still require normal source review before publication.

Implementation references: [PDF.js APIs](https://mozilla.github.io/pdf.js/api/), [Tesseract worker API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md), [IDP indicative Reading score tables](https://ielts.idp.com/turkey/results/scores/reading/en-gb).

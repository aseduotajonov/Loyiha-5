# PrepNova authenticated learner platform redesign

## Outcome

The authenticated learner interface has been rebuilt around the supplied 19-screen reference set. The implementation uses the screenshots for layout, density, navigation, typography, borders, spacing, status treatment, skill colours, card hierarchy, filters, and responsive intent. Screenshot names, scores, activity counts, conversations, community posts, billing details, and dates were not copied into the application.

The public marketing site, admin area, teacher area, and active test runners remain separate from the learner shell. Existing authentication, role checks, test autosave, scoring, Writing draft recovery, Speaking recording/evaluation, full-skills attempt state, notifications, and Stripe flows were preserved.

## Shared visual system

- Persistent 216 px desktop learner sidebar with the full reference navigation hierarchy.
- Mobile sticky top bar, focus-trapped navigation drawer, and four-item bottom navigation.
- Pale learner canvas, white panels, subtle borders/shadows, compact typography, and 12–14 px radii.
- Skill colours: Listening blue, Reading green, Writing orange, and Speaking purple.
- Real exam date, countdown, study streak, notification count, user identity, and plan in the shared shell.
- Real empty, loading, error, unavailable, locked, in-progress, completed, and evaluated states.
- Filters, grid/list switching, search, category tabs, and progressive “load more” rendering in the practice libraries.

## Route and navigation map

| Sidebar path    | Route              | Primary source                                                                 |
| --------------- | ------------------ | ------------------------------------------------------------------------------ |
| Dashboard       | `/dashboard`       | Attempts, results, Writing/Speaking evaluations, study plan, mistakes, profile |
| All Tests       | `/tests`           | Published tests/tasks/questions plus learner-owned latest activity             |
| Listening       | `/tests/listening` | Published Listening tests and owned attempts/results                           |
| Reading         | `/tests/reading`   | Published Reading tests and owned attempts/results                             |
| Writing         | `/writing`         | Published Writing tasks and owned drafts/submissions/evaluations               |
| Speaking        | `/speaking`        | Published Speaking prompts and owned submissions/evaluations                   |
| Full Mock       | `/full-mock`       | Published full-skills and diagnostic content, entitlements, owned attempts     |
| Results         | `/progress`        | Attempts, objective accuracy, results, and comparable trend series             |
| Learn & Improve | `/study-plan`      | Active generated study plan, tasks, profile, results, and mistakes             |
| Vocabulary      | `/vocabulary`      | Learner-owned vocabulary notebook and review schedule                          |
| Resources       | `/resources`       | Honest unavailable state; no resource model/API exists                         |
| Articles        | `/articles`        | Honest unavailable state; no article model/API exists                          |
| Messages        | `/messages`        | Honest unavailable state; no conversation/message backend exists               |
| Community       | `/community`       | Honest unavailable state; no post/comment/reaction backend exists              |
| Help Center     | `/help`            | Existing FAQ content and configured support email only                         |
| Settings        | `/profile`         | User/Profile records plus real active session count                            |
| Billing         | `/billing`         | Plans, subscriptions, entitlements, Stripe status, and payments                |
| Ask AI          | `/ask-ai`          | Honest unavailable state; general chat/history/safety backend absent           |

The Settings subnavigation links Profile, Learning Preferences, Exam Settings, Notifications, Security, Billing, and Connected Devices. Unsupported preference, two-factor, and trusted-device controls are labelled unavailable instead of being simulated.

## Safe action routing

- Listening start/resume: `/tests/listening/{testId}`
- Listening review: `/tests/listening/{testId}/review/{attemptId}`
- Reading start/resume: `/tests/reading/{testId}`
- Reading review: `/tests/reading/{testId}/review/{attemptId}`
- Writing task/draft: `/writing/task-1?taskId={taskId}` or `/writing/task-2?taskId={taskId}`
- Writing feedback: `/writing/submissions/{submissionId}`
- Speaking start: `/speaking/practice?questionId={questionId}`
- Speaking feedback: `/speaking/result/{submissionId}`
- Full-skills start/resume: `/full-mock/{testId}`
- Full-skills result: `/full-mock/{testId}/result?attemptId={attemptId}`
- Diagnostic start/result: `/tests/diagnostic/{testId}` and `/tests/diagnostic/{testId}/result`
- Progress download: `/api/reports/progress`, shown only when the plan entitlement is active
- Billing management and checkout continue to use the existing Stripe endpoints and confirmation UI.

No redesigned library card submits a test. Opening an in-progress card resumes the existing attempt; result cards open read-only review surfaces.

## Data integrity and unsupported surfaces

The new learner catalog is assembled server-side from published database content and ownership-scoped learner activity. It does not use mock arrays. Difficulty, duration, question count, premium state, latest status, score, action label, and route are derived from stored records.

The following screenshot concepts have no current backend and therefore use explicit unavailable states: resource downloads, editorial articles, conversations, instructor/support chat, community members/posts/reactions/rankings, general AI chat, per-channel notification preferences, country/phone/time-zone fields, two-factor authentication, trusted devices, and detailed device identities.

## Responsive and accessibility implementation

- The desktop sidebar becomes a mobile drawer below the `xl` breakpoint.
- Mobile drawer focus is trapped; Escape closes it; focus returns to the trigger.
- Main navigation, dropdowns, notifications, filters, grid/list controls, and status output include labels or live regions.
- Dense card grids collapse from four to three, two, and one column without fixed content widths.
- Filter/category rows scroll horizontally when necessary; tables use contained horizontal scrolling.
- Bottom safe-area padding and touch-sized priority controls are included for mobile devices.
- Reduced-motion and forced-colour rules remain supported globally.

## Verification completed

- `npm run typecheck`: passed.
- `npm run lint -- --max-warnings=0`: passed.
- `npm run test:unit`: 22/22 tests passed.
- Direct optimized `next build --webpack`: passed; 51 static pages generated and all dynamic routes compiled.
- Live `/api/health`: HTTP 200 with database connected.
- `npm run qa:authenticated-platform`: passed anonymous protection, 19 authenticated learner routes, learner-shell context contract, and the real catalog contract (15 published local activities during verification).
- Production wrapper correctly stopped because the local `.env` lacks deployment-only HTTPS, Supabase, Stripe, email, support, and legal configuration. This is an environment-readiness gate, not a compilation failure.
- Automated fresh viewport screenshots were not completed: both installed Chromium adapters opened their debugging socket but timed out before answering the first CDP `Page.enable` command. The harness now reports and isolates this failure instead of silently retaining an old report. Existing historical viewport reports were not used as proof for this redesign.

## Principal implementation files

- `src/components/student/student-shell.tsx`
- `src/components/student/learner-context-provider.tsx`
- `src/lib/learner-context.ts`
- `src/lib/learner-library.ts`
- `src/components/student/learner-practice-library.tsx`
- `src/app/dashboard/page.tsx`
- `src/app/progress/page.tsx`
- `src/components/student/settings-navigation.tsx`
- `scripts/qa-authenticated-platform.ts`

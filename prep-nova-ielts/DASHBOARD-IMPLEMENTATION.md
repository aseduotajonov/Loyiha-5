# PrepNova IELTS dashboard redesign and implementation report

Date: 2026-08-06

## Outcome

The authenticated learner dashboard was rebuilt around one priority: show the learner the most useful next action without overstating uncertain IELTS evidence. The public homepage, public marketing pages, test-taking flows, and admin interface were not redesigned in this work.

## Research and audit inputs

The supplied dashboard brief, the earlier SAT League audit instructions, the existing authenticated PrepNova routes, the Prisma data model, and the current learner services were inspected before implementation.

SAT League's public shell was reachable at <https://satleague.com/>, but this tool environment could not attach to the website owner's existing authenticated browser tab. No authenticated SAT League screen, route, or interaction is presented here as an observed fact. The implementation therefore uses only the structural principles explicitly requested in the supplied research brief: compact goal context, a dominant next action, fast access to practice, and restrained supporting metrics. It does not copy SAT League's visual styling, wording, information architecture, or any unverified product behavior.

## Existing-dashboard classification

| Classification   | Decision                                                                                                                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep             | Existing authentication/RBAC, `StudentShell`, header account and notification controls, shared UI primitives, design tokens, and user-owned database records.                                                                                      |
| Keep and improve | Profile target/exam context, active study-plan tasks, result/review routes, and the four-skill navigation model.                                                                                                                                   |
| Rebuild          | Dashboard hierarchy, overall/skill summaries, trend calculation, recommendation logic, weakness detection, recent attempts, activity metrics, loading/error handling, and responsive presentation.                                                 |
| Remove           | The unused dashboard aggregation that treated a latest single-skill score as an overall band, omitted standalone Writing/Speaking evidence, labeled deterministic copy as AI recommendations, and calculated streaks only from today's plan tasks. |

## Confirmed defects corrected

- A single-skill `TestResult.bandScore` could previously become the displayed overall band.
- Standalone Writing and Speaking evaluations were excluded from dashboard performance.
- Lifetime objective answers were mixed without controlling for attempt comparability.
- The recommendation copy was called AI-generated even though it was deterministic and generic.
- Study streaks fell to zero unless a plan task was completed on the current day and ignored actual test/Writing/Speaking activity.
- The dashboard had no comparable IELTS band trend visualization.
- There was no route-level loading UI, error recovery UI, or partial-data disclosure.
- Attempt and submission history queries did not all have indexes matching the dashboard's user/time sort.

## Implemented hierarchy

The desktop dashboard presents:

1. Compact learner context: name, date, IELTS pathway state, target band, and exam countdown.
2. One prominent recommended action with reason, expected outcome, estimated time, and saved progress when available.
3. A truthful overall four-skill summary and four skill cards.
4. Comparable IELTS Band Progress and an evidence-backed priority weakness.
5. Recent tests, Writing responses, and Speaking evaluations.
6. Supporting study-consistency metrics.
7. The exam-date planning prompt.

On narrow screens the DOM order remains recommendation, overall, skills, graph, weakness, attempts, consistency, and exam date. Tables become cards, chart controls become a native select, and primary actions remain full-width where useful.

## Data flow and backend integration

```text
requireAuth()
  -> getDashboardData(session.user.id)
     -> bounded user-owned Attempt, Writing, Speaking, StudyPlan, Mistake, and Subscription reads
     -> normalize objective and saved AI-evaluation records
     -> select comparable cohorts
     -> derive summaries, recommendation, weakness, attempts, and activity
     -> render the server dashboard
```

The server component calls the consolidated service directly; no redundant internal HTTP request or duplicate dashboard endpoint was added. Every learner record query is constrained by the authenticated `userId`. History reads are bounded, and Writing essay content, Speaking audio/transcripts, billing details, and other unnecessary private payloads are not selected.

The optional dashboard reads use `Promise.allSettled`. If one supporting source fails, the successful verified sections remain visible and the UI names the unavailable source. Failure of the required authenticated user record is handled by the route error boundary.

## Academic and analytics rules

### Overall band

An overall band is displayed only when one scored attempt contains all four section skills and non-null Listening, Reading, Writing, and Speaking component bands. A self-reported onboarding baseline is labeled as a setup baseline and is never promoted to a measured overall result.

### Skill bands and trends

- Listening and Reading use saved objective score conversions.
- Writing and Speaking use saved evaluated submissions and are explicitly labeled AI-estimated practice feedback unless stronger provenance exists.
- Overall comparisons are grouped by test type.
- Listening and Reading comparisons are grouped by skill and test type.
- Writing comparisons are grouped by Task 1 or Task 2.
- Speaking comparisons are grouped by part.
- The latest cohort is selected, sorted chronologically, and capped at eight points.
- Zero results show a truthful empty state; one result shows one point and no trend line; two or more comparable results may show a connected line and change summary.
- The target is displayed as a separate dashed reference and never as a historical result.

### Weakness detection

A precise weakness is withheld without repeated evidence. Objective question-type candidates require at least two scored attempts, at least four answers, and accuracy below 70%. Writing/Speaking criterion candidates require at least two evaluated responses below the learner target or a clearly labeled 6.5 reference when no target exists. Repeated unresolved saved mistakes and repeated target-band gaps may also support a weakness.

### Recommendation priority

1. Resume the newest saved in-progress test, Writing draft, or Speaking draft.
2. Start the next active study-plan task.
3. Address the strongest evidence-backed weakness.
4. Use a diagnostic to build a baseline when evidence is insufficient.

No recommendation is presented as model-generated AI advice.

### Study consistency

Activity is derived from recorded attempts, standalone Writing/Speaking work, and completed plan tasks. Streaks remain active when the learner's last activity was yesterday. Weekly calculations are explicitly UTC because the current profile schema has no learner timezone.

## Accessibility

- The chart is a lightweight responsive SVG with a title, description, labeled axes, keyboard-focusable points, non-color line/target distinction, and a data-derived summary.
- An expandable semantic table exposes every plotted result independently of the visual chart.
- Empty, one-point, pending, insufficient-data, partial-data, loading, and error states use text rather than color alone.
- Buttons and links retain visible focus treatment and practical touch target sizing.
- Recent attempts use a semantic table on desktop and ordered articles on mobile.
- Reduced-motion behavior continues to come from the shared design system.

## Database and performance changes

Migration `20260806193000_dashboard_query_indexes` adds:

- `Attempt(userId, updatedAt)`
- `WritingSubmission(userId, updatedAt)`
- `SpeakingSubmission(userId, updatedAt)`

The migration was validated and applied successfully to the configured local PostgreSQL database. Existing StudyPlan, DailyTask, MistakeItem, and Speaking created-time indexes were retained.

## Files inspected

Key inspected areas included the Prisma schema and migrations; authentication/RBAC; dashboard, progress, reports, study-plan, profile, test library, result/review, Writing, Speaking, subscription, notification, shell/navigation, and shared UI implementations; seed/QA scripts; and the supplied research/audit documents.

## Main implementation files

- `src/app/dashboard/page.tsx`
- `src/app/dashboard/loading.tsx`
- `src/app/dashboard/error.tsx`
- `src/components/student/dashboard-band-chart.tsx`
- `src/lib/dashboard.ts`
- `src/lib/dashboard-analytics.ts`
- `src/lib/dashboard-analytics.test.ts`
- `src/lib/student-dashboard.ts`
- `src/lib/speaking.ts`
- `scripts/qa-dashboard-data.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20260806193000_dashboard_query_indexes/migration.sql`

## Verification results

- Prisma schema validation: passed.
- Dashboard index migration deployment: passed.
- TypeScript: passed.
- ESLint: passed with zero warnings.
- Unit tests: 22/22 passed.
- Read-only dashboard data contract: passed for the returning-user record and a first-time empty account.
- Authenticated local dashboard request: HTTP 200 with the recommendation, progress chart, and consistency sections rendered.
- Direct Next.js optimized production compilation: passed, including TypeScript and all 45 generated/static page checks.
- The repository's production environment preflight still correctly blocks `npm run build` until deployment-only HTTPS, storage, Stripe, email, support, and legal environment values are configured. The direct Next compilation was run separately and passed.

The existing Chromium CDP responsive runner could not complete a new screenshot matrix under the current Node/Windows browser connection; it stalls before route inspection. Static responsive review and authenticated server rendering passed, but a full rendered 320/360/390/430/768/1024/1280/1440 screenshot matrix is therefore not claimed.

## Known limitations

- The profile schema does not store Academic versus General Training. The UI shows this as not set/not recorded instead of guessing.
- The profile schema does not store a learner timezone, so weekly metrics are explicitly UTC.
- The current evaluation schema does not persist a distinct human-review provenance or evaluation-failed/expired status. Saved Writing/Speaking scores are conservatively labeled AI-estimated practice feedback.
- Authenticated SAT League product screens remain unaudited in this execution environment; no unverified observation was used.

# PrepNova frontend redesign

## Outcome

PrepNova now uses one responsive visual system across its marketing pages, learner workspace, test library, skill practice, full-skills practice, pricing, authentication, billing, notifications, and admin surfaces. Existing data models, attempt persistence, scoring, autosave, recovery, AI-evaluation, authentication, and payment behavior remain intact.

## Design direction

- Calm education-product palette built around `#3157E1`, neutral ink, soft surfaces, and accessible semantic states.
- Dedicated skill accents: Listening violet, Reading blue, Writing amber, and Speaking green.
- Inter/system typography with tighter display tracking, clearer section hierarchy, and balanced long headings.
- Rounded cards, restrained elevation, generous spacing, 44px-or-larger interactive targets, and visible focus states.
- Responsive learner navigation with the full desktop information architecture and a four-item priority bottom bar on smaller screens.

## Major screen changes

- Homepage rebuilt in the requested conversion order: hero, trust strip, free diagnostic, four skills, AI features, analytics, how it works, pricing, FAQ, and final CTA.
- Public header and footer regrouped around IELTS skills, product education, resources, pricing, help, legal, and refund information.
- Learner shell rebuilt with Dashboard, All Tests, Listening, Reading, Writing, Speaking, and Full Mock navigation.
- Dashboard hierarchy strengthened around resume/continue, recommended next action, goal gap, skill summaries, weak areas, plan tasks, recent results, and review workload.
- Test library upgraded with search, five filters, skill-specific cards, better metadata scanning, and a mobile filter sheet.
- Listening, Reading, Writing, Speaking, and multi-skill runners received consistent exam-workspace surfaces without changing attempt behavior.
- Pricing and authentication pages were redesigned with clearer plan emphasis, feature scanning, checkout states, and learning-context panels.
- Real notification dropdown and notification center added using user-scoped notification records.
- Admin shell and reusable admin panels aligned to the new token system.

## Behavior preserved

- Auth and role redirects
- Listening and Reading answers, autosave, recovery, review, and submission
- Writing drafts, recovery, submission, and evaluation
- Speaking microphone checks, recordings, transcripts, submission, and feedback
- Diagnostic and full-skills attempt state and results
- Study plan, progress, mistakes, vocabulary, and reports
- Stripe checkout, webhook-confirmed access, portal, payment history, and billing notices
- Existing admin CRUD and publication workflows

## Verification

- `npm.cmd run typecheck` — passed
- `npm.cmd run lint` — passed
- `npm.cmd run test:unit` — 18/18 passed
- Prettier check for all redesigned files and shared components — passed
- Live headless-browser captures reviewed for homepage, test library, and pricing at 1440px

The repository-wide Prettier check still reports six pre-existing formatting differences in backend/test files outside this redesign. The existing full responsive CDP harness stalled in its Windows browser-control connection during this session, so it was not recorded as a successful run.

## Visual captures

- `verification-responsive/redesign-home-1440-settled.png`
- `verification-responsive/redesign-tests-1440.png`
- `verification-responsive/redesign-pricing-1440.png`

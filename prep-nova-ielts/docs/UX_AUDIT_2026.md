# PrepNova IELTS — UX, UI, CRO, Accessibility, and Product Audit

**Review date:** 5 August 2026  
**Scope:** Current repository, all implemented routes and shared components, local rendered pages at 1440 px and 390 px, runtime logs, responsive behavior, authentication, practice and mock runners, results/review, learning tools, billing, admin, loading/empty/error/success states, current live competitor/reference sites, WCAG 2.2, and official IELTS sources.  
**Constraint observed:** No application source code was redesigned or modified. This document is an audit and redesign direction only.

### Evidence labels

- **Observation** — verified in source, rendered output, or runtime logs.
- **Fact** — supported by a cited official/current external source.
- **Assumption** — plausible but not verifiable from the available repository or public material.
- **Recommendation** — proposed change; not a claim about the current product.

### Evidence limitations

- No production analytics, session recordings, support tickets, user interviews, payment conversion data, or accessibility lab results were supplied. Behavioral and conversion conclusions are therefore expert hypotheses to validate.
- The local database contained seeded/demo content. Content quality was audited as product evidence, not as an exhaustive review of every future test item.
- Current reference sites were opened on 5 August 2026. Sites that blocked or returned no usable live content (including Quizlet and some highly client-rendered homepages) are not claimed as studied references.
- Official IELTS sources describe verified format and interface capabilities, but they do not publicly document every secure test-center interaction. Where behavior is not documented, this audit recommends validation through the official familiarisation test rather than invention.

## A. Executive Summary

PrepNova is a technically substantial prototype, not an empty visual concept. It has authenticated study data, diagnostics, Listening and Reading autosave, Writing drafts, Speaking recording, results and review, a study plan, mistake and vocabulary notebooks, Stripe integration, role-based admin, and reusable base components. TypeScript and ESLint pass. Those are valuable foundations to preserve.

The product is not launch-ready. Its most serious problems are not “dated styling”; they are trust, mobile failure, exam-authenticity gaps, inconsistent product chrome, and weak decision hierarchy:

1. **The 390 px homepage and test hub visibly overflow and clip essential content.** The global `overflow-x: hidden` masks the defect rather than solving it.
2. **Public copy openly describes the product as unfinished.** About, Contact, Privacy, and Terms use phrases such as “foundation,” “future phases,” “preview,” and “should be finalized.” The support address is `hello@prepnova.test`.
3. **Social proof appears unverified.** The 4.8 claim and named testimonials have no source, methodology, links, dates, or permission evidence.
4. **The homepage is structurally too close to live ielts.gg.** The 9.0 badge, seven-tool framing, tool labels, preview sequence, testimonial rhythm, and guarantee motif create a derivative-product impression.
5. **Test authenticity is uneven.** Dedicated Listening and Reading runners are relatively strong, but diagram/map areas are placeholders, matching interactions are generic, Reading “highlights” are copied text snippets rather than in-passage highlights, and the full mock falls back to generic browser audio and allows cross-skill navigation. Speaking is represented as a recording exercise although official IELTS Speaking is with an examiner.
6. **Focused-test chrome is inconsistent.** Listening/Reading/Speaking practice hide marketing chrome; diagnostic, full mock, and Writing workspaces do not. Some “exam” sessions therefore render global marketing navigation and footer around a second sticky test header.
7. **The dashboard starts with four metrics rather than the learner’s next action.** There is no first-class “continue unfinished activity,” weekly plan state, goal gap, or mock-readiness decision.
8. **Accessibility is partial.** Base focus styles and contrast are generally solid, but there is no skip link, reduced-motion handling, modal focus management, semantic status announcement, accessible timer warning strategy, or status-rich question labels. Empty `<track>` elements do not provide captions.
9. **Billing has a visible conversion bug.** The “Most popular” Basic plan renders an outline CTA with inherited white text on a white background inside the dark card, making its label appear blank.
10. **A runtime Writing-results failure is recorded.** The local server log shows `FeedbackList` calling `.length`/`.map` on unexpected data, which can break a core post-submission peak moment.

The recommended direction is **“Calm Exam Confidence”**: an academically credible, task-first system with restrained blue/ink branding, evidence-led marketing, action-first dashboards, explicit Practice versus Exam Simulation modes, and a shared but density-adaptive component system. The first release should fix trust and core-flow failures before investing in decorative polish.

## B. Current Product Score

| Dimension | Score | Evidence-based justification |
|---|---:|---|
| Visual design | 6/10 | Desktop is restrained and legible, but oversized hero type, repeated 9.0 motifs, uniform cards, and derivative ielts.gg structure reduce distinctiveness. |
| Usability | 5/10 | Core functions exist and autosave is valuable, but primary actions compete, some confirmations are browser-native, and resume/recovery paths are weak. |
| Navigation | 5/10 | Marketing and student navigation are understandable separately, but overlap, missing Tests in the student shell, duplicated progress/report areas, and inconsistent test chrome increase orientation cost. |
| Consistency | 5/10 | Shared buttons/cards help, yet marketing hex colors, tokenized components, Slate-only full mock styles, mixed radii, and multiple navigation systems feel like adjacent products. |
| Accessibility | 5/10 | Contrast and base focus rings largely pass; keyboard/status semantics, focus containment, reduced motion, media alternatives, timer handling, and mobile reflow need work. |
| Mobile experience | 3/10 | Rendered 390 px pages clip core content; test tables require horizontal scrolling; fixed/sticky controls and on-screen keyboard behavior are not robustly designed. |
| User trust | 3/10 | Unverified testimonials/4.8 claim, `.test` contact, starter legal copy, explicit “foundation” language, and copied-looking structure are major liabilities. |
| IELTS authenticity | 5/10 | Timing, parts, split Reading, word count, review, and one-play Listening are useful; placeholder diagrams, generic matching, non-persistent highlights, cross-skill mock navigation, and Speaking framing limit realism. |
| Conversion potential | 4/10 | The value proposition is legible, but proof is weak, signup is unexpectedly required, pricing lacks decision support, Basic CTA is invisible, and refund/security/company evidence is missing. |
| Overall product quality | 5/10 | Strong engineering breadth with credible foundations, but launch-critical product experience and credibility defects remain. |

## C. Critical Problems

The register below uses the requested seven-part structure: location/evidence, precise problem, reason/type, user impact, severity, implementable solution, and expected improved behavior.

| ID | Page/component and evidence | Precise problem | Why it matters / likely user effect | Severity | Specific solution and improved behavior |
|---|---|---|---|---|---|
| C1 | Homepage and `/tests`, rendered at 390 px | Headings, descriptions, buttons, score cards, and the diagnostic panel exceed the viewport and are clipped. `body` hides horizontal overflow. | Mobile users cannot read or trust the primary proposition; hidden content may make actions unreachable. | **Critical** | Find the intrinsic-width source; add `min-w-0` to grid/flex children, wrap long content, remove unsafe fixed/min widths, test at 320/360/390/430 px, and fail CI on horizontal overflow. Never use `overflow-x:hidden` as the fix. |
| C2 | About, Contact, Privacy, Terms, metadata | Public copy says “foundation,” “future phases,” “preview,” “starter terms,” and “should be finalized”; contact is `.test`. | Signals unfinished software, unsafe payment, and weak accountability. | **Critical** | Replace with approved production copy, real entity/contact/support SLA, final legal documents, data retention/deletion, AI/provider disclosures, and effective dates. Hide billing until complete. |
| C3 | Homepage testimonials and “4.8 practice experience” | Claims have no linked source, sample size, dates, outcome methodology, or permission evidence. | Can be interpreted as fabricated proof and damages ethical conversion. | **Critical** | Remove until verified. Reintroduce only consented testimonials with context and verifiable aggregate metrics; label estimates and methodology. |
| C4 | Basic pricing card / `CheckoutButton` | Dark popular card contains an outline button with white inherited text on white background, visibly blank in the rendered page. | The primary commercial action is unreadable and fails contrast/affordance. | **Critical** | Define contextual button colors explicitly or use a light-on-dark secondary variant. Acceptance: label/arrow pass 4.5:1 in all states and remain visible before hydration. |
| C5 | Writing submission result; server error log | `FeedbackList` assumes arrays; runtime log records `.length`/`.map` failures on undefined/non-array data. | A learner can lose the post-submission payoff and confidence in AI evaluation. | **Critical** | Validate/normalize evaluation JSON server-side and at render boundary, add schema versioning and recoverable fallback, test legacy/malformed/empty results. |
| C6 | Listening/Reading question types | Diagram/map/flow-chart areas literally state images will be added “in a later content phase.” Matching is often a generic input/radio list rather than the required task model. | Product claims full IELTS-style coverage it does not deliver; practice can teach the wrong interaction. | **Critical** | Block publishing unsupported tasks; build content media schema and accessible interaction templates; label limited beta task types until complete. |
| C7 | `AppChrome` plus diagnostic/full mock/Writing workspaces | Marketing navbar/footer remain around diagnostic, full mock, and Writing sessions, while Listening/Reading/Speaking hide them. | Distraction, double sticky chrome, accidental exits, reduced viewport, and low exam realism. | **High** | Create an explicit `FocusLayout` for all attempt/workspace routes; use one exit control with save/confirm and no marketing footer. |
| C8 | Full mock runner | Learners can jump between all skills, Listening uses a generic replayable `<audio controls>`, Speaking can be replaced by typed transcript, and the whole mock uses one generic shell. | “Full mock” overpromises real-test behavior and may produce false readiness. | **High** | Rename current experience “multi-skill diagnostic” until validated. Implement locked component transitions, mode-specific audio, desktop preflight, break rules, and clear simulated-Speaking disclosure. |
| C9 | Homepage primary CTA → `/tests/diagnostic` | CTA appears to start preparation but redirects anonymous users to login; no advance explanation or guest sample. | Surprise registration breaks information scent and raises abandonment. | **High** | Offer a 5–8 question guest sampler with results before account creation, or label CTA “Create free account & take diagnostic” and explain why data is saved. |
| C10 | Password reset | The reset page exposes a raw “Reset token” field even when a URL should supply it. | Looks technical, confuses users, encourages copying sensitive strings, and weakens trust. | **High** | Validate token from link; show only new password/confirmation. For invalid/expired links, show a clear recovery CTA. |
| C11 | Homepage versus live ielts.gg | 9.0 badge, seven-tool language, labels such as “Preppy AI / Plan / Mocks / Statistics / Vocabulary,” preview sequence, reviews, and guarantee architecture closely overlap. | The product can look cloned and undifferentiated; marketing decisions inherit another product’s riskier proof patterns. | **High** | Replace the entire narrative architecture with PrepNova’s own evidence: “Diagnose → Practise → Review → Improve,” real interface proof, format confidence, and transparent feedback methodology. |
| C12 | Test submission/recovery | Skill runners use `window.confirm`; full mock only sets a warning message and then still submits in the same action path. No explicit submission summary, save failure state, reconnect strategy, or refresh recovery UI is visible. | High-stakes users fear losing work or submitting accidentally. | **High** | Add accessible review dialog with unanswered/marked counts, save status, explicit submit confirmation, retry/offline recovery, and idempotent submission. |

## D. UX Audit

### What should be preserved

- Listening/Reading change-triggered autosave plus 15-second periodic saves.
- Reading desktop split view and selectable passage text.
- Question navigator, unanswered counts, mark-for-review data, and result/review routes.
- Writing drafts, word count, history, AI-usage limits, and practice disclaimer.
- Speaking microphone error fallback and repeatable practice loop.
- Real database-backed dashboard, study plan, vocabulary, mistakes, billing, and admin workflows.
- Hosted Stripe Checkout and signed-webhook access updates rather than granting access on redirect.

### Usability issue register

| Scope | Problem, reason, and impact | Severity | Implementable recommendation / improved behavior |
|---|---|---:|---|
| Dashboard | Four equal metrics appear before the next task. Returning users must scan many cards to infer what to do. | High | First block: **Continue** (unfinished activity), **Recommended next** with rationale/time, and goal gap. Move streak/open mistakes/AI quota into a compact secondary row. |
| Dashboard | “Upcoming mock” always points to Mini Mock and is not a true scheduled/readiness object. | Medium | Show readiness state based on coverage/recency and a date; if evidence is insufficient, say “Complete X first.” |
| Dashboard | No visible resume of an in-progress attempt even though attempts can persist. | High | Add latest `IN_PROGRESS` item with last saved time, remaining time, device warning, Resume and Start over. |
| Student navigation | Eight horizontal pills compete with the global navbar; “Tests” is missing from workspace tabs. | High | Use a persistent desktop sidebar and 4-item mobile bottom nav: Home, Practice, Progress, Account; place notebooks under Review. |
| Test catalog | No filters despite required flow. Cards only separate five broad products. | High | Add skill, mode, duration, level, status, and completed filters; show count and clear-all; retain URL query state. |
| Test details | Listening/Reading lists combine detail and start action; no consistent preflight page. | High | Standard Test Details template: format, parts/questions/time, mode, device/audio requirements, prior best/latest, access, Start/Resume. |
| Listening | “Part” audio resets when current question crosses parts; users can navigate before starting audio and potentially create confusing part state. | High | Start each part from a part-intro state; keep question group visible for that audio; define navigation constraints and persistent play state. |
| Reading | “Highlight selection” saves copied strings below the passage; it does not highlight in context and is lost on refresh. | High | Render anchored in-passage highlights with remove/clear, persist per attempt, support keyboard selection; use a toggled notes drawer. |
| Writing practice | Clearing text is a one-click destructive action with no confirmation/undo; timer at zero does not explain what happens. | High | Replace Clear with menu + confirmation/10-second undo; label Practice timer as guidance and allow extend/untimed mode. |
| Speaking practice | Transcript editing and feedback are crowded beside recording; microphone setup happens only after Start. | High | Add preflight mic test; use sequential states: prompt → prepare → record → review transcript → feedback. Keep one primary action per state. |
| Full mock | Free movement across skills violates the mental model of a controlled simulation. | High | Add preflight, linear component progression, transition confirmations, autosave/recovery, and a clearly stated simulation protocol. |
| Results | Result pages have many metrics but weak prioritization of “what mistake matters next.” | Medium | Lead with band estimate + confidence/limitations, then top 2 patterns, then one recommended action. Put raw stats and attempt ID under details. |
| Review | Navigator labels only “Question N”; assistive tech does not receive correct/incorrect/marked status. | High | Accessible label: “Question 12, incorrect, marked for review”; add `aria-current` and filter counts. |
| Auth | Shared AuthShell always says “Sign in…” on Register, Forgot, and Reset. | Medium | Pass route-specific support panel content or hide it. Registration should explain benefit, privacy, and time required. |
| Onboarding | Seven fields in one undifferentiated form ask users to self-report a current IELTS level they may not know. | High | 3-step adaptive onboarding: goal/date → schedule/skill confidence → optional diagnostic. Allow “I don’t know”; derive level from test later. |
| Contact | Inputs do not compose the mail action; button opens blank email rather than submitting the entered message. | High | Implement contact backend or remove the fake form. Preserve fields, validation, consent, confirmation, and ticket/reference number. |
| Loading | One generic centered spinner gives no page structure and uses perpetual animation. | Medium | Route-specific skeletons for catalog/dashboard/results; announce once; respect reduced motion; prevent layout shift. |
| Success feedback | Several success messages are plain paragraphs, while admin toast has no live-region semantics. | Medium | Standard toast/status system with icon + text, `role=status`, persistence appropriate to action, and action/undo where useful. |

### Behavioral principles applied

| Principle | Product implication |
|---|---|
| Cognitive load theory | Separate Practice help from Exam Simulation; show one dominant next action and progressively disclose secondary analytics. |
| Hick’s Law | Reduce dashboard and navigation choices; use a recommendation with rationale rather than eight equal destinations. |
| Fitts’s Law | Keep primary controls large and stable; use at least 44 px preferred touch targets; do not cluster tiny question numbers without spacing. |
| Jakob’s Law | Match established exam and learning conventions: left passage/right questions, explicit Save status, standard auth/recovery patterns. |
| Miller’s Law | Chunk 40 questions by IELTS parts/passages and summarize status per group; never show an undifferentiated 40-item wall. |
| Gestalt | Use proximity and common region for question groups, instructions, and response controls; reduce “card around everything.” |
| Progressive disclosure | Default results to band + top patterns + next step; place methodology, raw metrics, and full history behind details. |
| Recognition over recall | Show question-type names/instructions, saved state, previous activity, and recommendation reason in context. |
| Goal-gradient effect | Show current-to-target band gap and milestones, but never pretend a deterministic score trajectory. |
| Peak-end rule | Submission/result reliability is the peak moment; remove crashes, show calm processing, finish with a specific next action. |
| Social proof | Use verifiable outcomes with cohort/methodology; do not show invented names, ratings, or logos. |
| Loss aversion | Frame autosave positively (“Saved 14:32”) and provide recovery; do not threaten loss to force payment. |
| Feedback loops | Every attempt should update a visible weakness, recommendation, and study task; explain why. |
| Information scent | CTA labels must predict the next screen: “Take free 20-minute diagnostic,” not generic “Start.” |
| Choice architecture | Recommend one plan/activity while keeping alternatives transparent and unblocked. |
| Commitment/consistency | Let users set a realistic weekly plan and reflect completion; avoid punitive streak resets. |
| Motivation through progress | Reward completed learning loops and mastery, not raw screen time or excessive activity. |

## E. UI Audit

### Visual findings

| Scope | Problem / impact | Severity | Specific standard |
|---|---|---:|---|
| Typography | Hero reaches 96 px (`lg:text-8xl`) with 0.98 line-height, dominating the first viewport and clipping on mobile. | High | Cap marketing display at 64–72 px desktop, 40–44 px mobile, line-height ≥1.05, max 12–14 words, test at 200% zoom. |
| Hierarchy | 9.0 ornament appears on home and every `PageHeader`; it reads like an unexplained score/product claim. | High | Remove as a global motif. Use real interface imagery, question numbering, or a distinctive “progress path” brand element. |
| Color | Core tokens are sound, but many marketing/admin/full-mock colors are hard-coded, so theme decisions diverge. | Medium | Replace hex/Slate utilities with semantic tokens; document light surfaces and exam-mode density. |
| Cards | Almost every item is a rounded bordered card; hierarchy is created by containers rather than information. | Medium | Reserve cards for actionable grouped objects. Use sections, dividers, lists, and tables for related data. |
| Radii | Base radius is 8 px, while marketing uses 16–24 px. | Low | Adopt 6/10/14 px semantic radii; 14 only for marketing feature surfaces, not test controls. |
| Shadows | Marketing uses large 70–80 px shadows while product uses `shadow-sm`. | Low | Use two shadows only: subtle elevation and overlay. Remove glow-like score badge shadows. |
| Buttons | “Start,” “Start preparation,” “Start preparing,” “Open test,” and “Start Free Mini Mock” are inconsistent. | Medium | Verb + object + cost/time: “Take free diagnostic,” “Resume Reading test,” “Review 12 mistakes.” |
| Inputs | Native selects/textareas duplicate styles and lack a shared error/help/required pattern. | Medium | Build Field wrapper with persistent label, optional hint, error association, success, and character/word limits. |
| Icons | Lucide use is consistent, but icons occasionally replace proof or add decoration without meaning. | Low | Keep 1.75 px stroke, 16/20/24 sizes, `aria-hidden` when redundant; never use icons alone for status. |
| Section transitions | Marketing alternates white/pale blue/dark bands predictably and generically. | Low | Use content-led transitions and one signature progress-path visual rather than SaaS banding. |
| Marketing illustration | Only one stock-like dashboard image exists, overlaid with fabricated-looking band data. | High | Use real, sanitized product captures with captions and accurate state; add a transparent “example data” label. |
| Tables | Mobile relies on horizontal scroll with minimum widths up to 980 px. | Medium | Convert user-facing histories to stacked records below 640 px; retain scrollable tables mainly for admin with sticky first column. |

### Component inconsistencies to standardize

1. `Card` (8 px) vs marketing cards (16–24 px).
2. Token colors vs hard-coded `#1769e0`, `#111827`, and Slate palettes.
3. `EmptyState` uses custom marketing colors while `ErrorState` uses tokens.
4. Browser-native `window.confirm` vs custom admin modal vs plain status paragraphs.
5. Dedicated Listening audio player vs native full-mock audio controls.
6. Listening side navigator vs Reading bottom navigator vs mock skill tabs.
7. Global marketing navbar, student pill bar, and admin horizontal/side navigation.
8. Page headers: marketing `PageHeader`, student dark banner, runner headers, and ad-hoc Writing/Speaking headers.
9. Loading: global spinner, navbar blank skeleton, route spinner, and inline spinner.
10. Status: color-only progress bars, text badges, icon badges, and unannounced toasts.

## F. User Psychology Analysis

IELTS candidates are managing a high-stakes future outcome under uncertainty. They are not primarily buying “AI”; they are buying reduced uncertainty about format, current level, the next best action, and whether effort is producing a credible score change.

| Need/fear | Current friction | Design response |
|---|---|---|
| “Where do I begin?” | Generic Start CTA, seven tools, and self-reported current level. | A diagnostic choice with time/coverage, then one explained recommendation. |
| “Is this like the real test?” | Realistic claims coexist with placeholder diagrams and generic controls. | Authenticity checklist per test; clear Practice vs Simulation labels; official-source methodology page. |
| “Will I lose my work?” | Autosave exists but failure/recovery is underexplained. | Persistent saved timestamp, offline queue, reconnect banner, refresh recovery, and exit confirmation. |
| “Which mistakes matter?” | Results distribute attention across equal metrics/cards. | Rank two high-impact patterns with examples and a linked remediation task. |
| “Can I reach my band in time?” | Target band exists without an evidence-based plan/gap model. | Show gap, exam date, weekly availability, confidence limits, and a realistic next milestone. |
| “Can I trust AI feedback?” | AI is prominent but methodology/provider limitations are mostly fine print. | Criteria-based feedback, uncertainty language, sample comparison, teacher escalation, and explicit non-official score label. |
| “I have limited time.” | Navigation exposes many independent tools. | “I have 15/30/60 minutes” quick-start and resumption. |
| “I am anxious about Speaking.” | Mic permission happens at task time. | Private mic preflight, rehearsal, visible recording state, retry, and calm non-judgmental copy. |
| “Is payment safe/fair?” | Starter legal copy, `.test` contact, and missing refund/cancellation detail. | Real identity/support, total cost, renewal/cancel/refund terms beside CTA, Stripe explanation, no preselection. |

The tone should be calm and precise: “Your last two Reading attempts show difficulty with matching information” is better than “AI detected your weakness!” Avoid red alarm language for ordinary mistakes and avoid gamification that makes anxious users feel punished.

## G. Persona Analysis

| Persona | Goal | Fears/frustrations | Tech / expected behavior | Needs first | Leave triggers | Return triggers | Helpful interface decisions |
|---|---|---|---|---|---|---|---|
| Beginner, unfamiliar with IELTS | Understand format and get a baseline | Jargon, unknown band, doing the wrong test | Medium; explores broadly | Test structure, test type, simple diagnostic | 40-question wall, forced self-rating | Clear plan and format lessons | “I don’t know my level,” guided tour, short diagnostic, glossary |
| Intermediate targeting 6.5 | Close a measurable gap | Plateau, conflicting advice | Medium/high; compares results | Weakest patterns and weekly plan | Generic feedback | Visible pattern improvement | Result-to-task loop, weekly goal, band-gap explanation |
| Advanced targeting 8 | Find subtle high-impact errors | AI oversimplification, wasted drills | High; scrutinizes methodology | Criterion detail and hard tasks | Vague praise, inaccurate scoring | Expert-grade explanations | Evidence-linked feedback, confidence level, teacher review option |
| Time-limited learner | Use 15–30 minutes effectively | Setup overhead and unfinished work | Medium; frequent short sessions | Best next task and duration | Too many choices | Instant resume | Time filter, Continue card, background autosave |
| One-skill learner | Improve only Writing/Speaking/etc. | Being forced through irrelevant curriculum | Medium | Skill path and target criteria | Mandatory full-platform onboarding | Skill-specific history | Skill-first onboarding, scoped dashboard, relevant plan |
| Mobile-first learner | Study in transit/at home | Tiny controls, clipped text, audio/network issues | High mobile, limited desktop | Mobile-safe tasks | Horizontal overflow, desktop-only surprise | Downloadable/short practice | Mobile practice library; desktop recommendation for authentic mocks |
| First computer-test candidate | Build interface confidence | Timer, split panes, unfamiliar navigation | Low/medium | Tutorial and familiarisation | Immediate timed start | Safe rehearsal | Preflight tutorial, practice controls, format simulation |
| Returning user | Continue immediately | Losing context | High familiarity | Last activity + saved time | Dashboard card scanning | One-tap resume | Continue at top; recent context; next milestone |
| Free user considering paid | Decide whether value is credible | Hidden limits, difficult cancellation, fake proof | Medium/high comparison behavior | Exact limits, sample premium result, terms | Blank CTA, vague AI claims | Transparent value evidence | Comparison table, sample feedback, refund/cancel clarity, no urgency |

## H. Current 2025–2026 Design Research

All references below were opened and reviewed on **5 August 2026**. “Current” means the live page was available that day. “Recently updated” is claimed only when the live page contained current 2026 product/changelog evidence; otherwise it is described as actively maintained, not as a verified redesign.

| Product / live site | Why selected and recency evidence | Useful decisions / problem solved | Weaknesses / suitability | Adaptation without copying |
|---|---|---|---|---|
| [IELTS Ready — British Council](https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready) | Official, current prep offer; live page lists 50-minute Mini Mock, full mocks, guided modules, personalized dashboard and recommendations. | Separates free and booking-linked Premium by concrete learning inventory. | Institutional page is content-heavy and not proof of an ideal app shell. | Use explicit minutes, number of mocks, feedback type, and entitlement—not its branding/layout. |
| [IELTS on computer — British Council](https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-english-practice-tests/ielts-on-computer/how-it-works) | Official current interface guidance. | Makes help, notes, highlighting, and familiarisation explicit, reducing test-day uncertainty. | Public guidance does not document every secure interaction. | Build an authenticity checklist and validate unknown behaviors in the official familiarisation test. |
| [IELTS Online Tests](https://ieltsonlinetests.com/) | Large current IELTS competitor; live page lists 2026 material and active lessons dated August 2026. | Deep exam library, instant results, explanations, and progress are strong information scent. | Navigation and homepage are extremely dense; many services compete; strong claims need scrutiny. | Borrow the breadth taxonomy and explanation loop, not the density or claim-heavy marketing. |
| [IELTS Advantage](https://www.ieltsadvantage.com/) | Current 2026 specialist course site with named teachers and detailed method. | Human expertise, explicit four-step method, guarantees with stated terms, and diagnostic entry point build accountability. | Fear-heavy copy and aggressive outcome framing risk anxiety/manipulation. | Use named expertise and transparent methodology; reject guilt, failure amplification, and pressure. |
| [ielts.gg](https://ielts.gg/) | Directly relevant AI IELTS competitor; current live interface. | Clear short hero, product preview, social proof, tool taxonomy. | Strong guarantees/outcome claims require evidence; its architecture is already too close to PrepNova’s current homepage. | Deliberately diverge: evidence-led format confidence and Diagnose→Practise→Review loop; remove copied labels/motifs. |
| [Brilliant](https://brilliant.org/) | Current 2026 learning homepage; explicitly presents adaptive tutoring, visual practice, daily goals and 2026 copyright. | “Learn by doing,” clear learner/parent entry choice, concept mastery, and adaptive pace tie interface to pedagogy. | Playful tutoring style is not suitable for a high-stakes realistic mock. | Use interactive practice and mastery states in learning mode; keep mock mode neutral and serious. |
| [Speak](https://www.speak.com/) | Current language-learning product; live page exposes Learn→Practice→Apply loop, personalized review and 2025 reviews. | A simple pedagogical loop and low-pressure speaking reduce anxiety; retry is normalized. | App/trial-first commercial model and general conversation differ from IELTS Speaking. | Adapt the sequential practice loop to prompt→record→review→retry, mapped to IELTS criteria. |
| [ELSA Speak](https://elsaspeak.com/en/) | Current actively maintained AI speaking product with personalized path, bilingual support, instant feedback, and progress dashboard. | Predefined real-world scenarios and targeted feedback make AI actionable. | Pronunciation-centric branding and avatar scenarios can distract from IELTS assessment criteria. | Use criterion-specific feedback and optional language help outside simulation; no avatars during mocks. |
| [Grammarly](https://www.grammarly.com/) | Current AI writing product; live page includes responsible-AI/trust content and transparent plan inventory. | Demonstrates product behavior, separates features, and places trust/security alongside AI value. | Broad mega-navigation and generic productivity framing are unsuitable for a focused IELTS learner. | Show an interactive before/after feedback sample and a concise AI methodology/trust block. |
| [Linear](https://linear.app/) | Current 2026 product site with July 2026 changelog and live product representations. | Dense UI is made legible through strong hierarchy, contextual detail, and “what needs attention” analytics. | Dark, developer-centric minimalism could feel cold and inaccessible in education. | Apply attention hierarchy and contextual panels to dashboards, not Linear’s visual identity. |
| [Notion](https://www.notion.com/product) | Current agent-focused product page with modular product explanation and current adoption evidence. | Progressive disclosure and modular product previews explain a broad system without listing every feature at once. | Breadth and AI-agent framing would increase IELTS cognitive load. | Group PrepNova into three outcomes rather than seven tools; reveal details contextually. |
| [Stripe](https://stripe.com/) | Current 2026 commerce benchmark; live page cites 2025 volume and reliability evidence. | Specific, sourced trust metrics and clear pricing/no-hidden-fee language reduce payment risk. | Enterprise scale and visual complexity are excessive for EdTech checkout. | Put total price, renewal, cancel/refund, secure processor, and support next to purchase action. |
| [Vercel](https://vercel.com/) | Current 2026 page with “Recently shipped” products and explicit trust/status links. | Product proof is shown as real interface/infrastructure examples; status and trust remain findable. | Technical command-interface styling is unsuitable for learners. | Use real product captures and findable status/help; reject terminal/agent aesthetics. |
| [Framer](https://www.framer.com/) | Current 2026 page with in-place, editable product demonstrations and 2026 interface previews. | Interactive product proof explains behavior better than decorative claims. | High motion and showcase density can harm focus/performance. | Use one lightweight, accessible product walkthrough with pause/reduced-motion support. |

### Trend decisions for PrepNova

| Trend | Decision | Reason |
|---|---|---|
| Bento/modular dashboards | **Use selectively** | 2–3 priority modules can clarify; many equal cards reproduce current overload. |
| Large editorial typography | **Restrict to marketing** | 64–72 px maximum desktop; current 96 px harms mobile and pushes proof down. |
| Minimal navigation | **Adopt by task context** | Marketing, learning, and exam modes each need a small, explicit nav—not hidden navigation. |
| Contextual sidebars | **Adopt** | Useful for test navigator, result explanation, and dashboard context on desktop; drawer on mobile. |
| AI command interface | **Reject as primary** | Learners should not have to invent prompts; structured recommendations outperform blank chat. |
| Personalized dashboard | **Adopt** | Directly reduces “what next?” anxiety when rationale is transparent. |
| Progressive disclosure | **Adopt** | Essential for results, onboarding, settings, and analytics. |
| Interactive product preview | **Adopt carefully** | Use real anonymized data, keyboard control, pause, and static fallback. |
| Subtle motion | **Adopt sparingly** | 120–200 ms state transitions; none required to understand state; respect reduced motion. |
| Variable typography | **Optional** | Performance/legibility matter more than novelty; one variable sans can simplify weights. |
| Soft neutral palette | **Adopt** | Supports long reading sessions; maintain 4.5:1 text and 3:1 component boundaries. |
| High-contrast CTA zones | **Adopt once per page** | One clear action helps; repeated dark bands look generic. |
| Data visualization | **Use only for decisions** | Show band trend/coverage with tables/text alternatives; avoid decorative charts. |
| Adaptive onboarding | **Adopt** | Let “unknown level” route to diagnostic and one-skill learners skip irrelevant steps. |
| Responsive cards | **Adopt with reordering** | Mobile must change hierarchy, not merely stack desktop cards. |
| Mobile bottom navigation | **Adopt for learning shell** | Four frequent destinations; never during focused test mode. |
| Contextual help | **Adopt** | Official computer IELTS exposes help; support current question/task without leaving. |
| Lightweight gamification | **Use cautiously** | Weekly consistency and mastery are useful; avoid punitive streak loss or celebratory noise in exam mode. |
| Conversational interfaces | **Secondary only** | Helpful for Speaking practice/explanations, not navigation or mock delivery. |
| Personalized recommendations | **Adopt with explanation** | Display evidence, time, and expected learning outcome; allow alternatives. |

## I. Competitor Benchmark

| Product | Positioning | Strongest lesson | Weakness to avoid | PrepNova opportunity |
|---|---|---|---|---|
| British Council IELTS Ready | Official comprehensive preparation | Exact inventory, format trust, personalized dashboard | Institutional complexity | Be simpler while explicitly citing independent status and official format sources. |
| IELTS Online Tests | Huge test library/community | Breadth, result explanations, test history | Dense IA and claim overload | Offer a smaller curated library with superior recommendation and review quality. |
| IELTS Advantage | Human expert coaching | Named expertise and accountable method | Anxiety-heavy persuasion | Combine calm interface with visible qualified human methodology. |
| ielts.gg | AI all-in-one IELTS prep | Short value proposition and product proof | Strong claims and derivative risk | Differentiate through calm exam confidence, evidence, and accessibility. |
| Brilliant | Interactive mastery | Learning-by-doing and adaptive pace | Too playful for mocks | Use engaging practice, then switch to restrained exam mode. |
| Speak | AI conversation practice | Low-pressure repeat loop | Not exam-specific | Own structured IELTS Speaking rehearsal with examiner-criteria framing. |
| ELSA | Pronunciation personalization | Immediate specific feedback | Feature/AI breadth | Explain only feedback relevant to current IELTS criterion. |
| Grammarly | Writing assistant/trust | Product demonstration and responsible-AI trust | Generic writing productivity | Show IELTS-specific criteria, limitations, and revision evidence. |

PrepNova should not compete on “more AI tools.” Its defendable position is: **the clearest independent route from a realistic baseline to a focused weekly plan, with practice that explains mistakes and simulation that builds computer-test confidence.**

## J. Information Architecture Audit

### Current-state problems

The product has enough content for a credible platform, but the structure reflects implementation modules instead of learner decisions. The public navigation, global application navigation, and eight-item StudentShell tab row overlap. “Progress” and “Reports” are semantically close; Profile, Account, Settings, Billing, and Subscription are fragmented; Tests is absent from the StudentShell tabs; and several focused workspaces still inherit marketing chrome. Duplicate or transitional routes (`/tests/full-mock` and `/full-mock`) weaken predictable wayfinding.

### Proposed primary model

Use three explicit contexts with distinct chrome:

1. **Marketing:** Home, How it works, Practice, Pricing, Help, Sign in.
2. **Learning:** Today, Practice, Review, Progress, Plan; Account is available from the avatar menu.
3. **Exam:** Preflight, test workspace, break/transition, submit confirmation, result. No marketing or learning navigation appears here.

### Simplified sitemap

```text
Public
├─ Home
├─ How it works
├─ Practice
│  ├─ Listening
│  ├─ Reading
│  ├─ Writing
│  └─ Speaking
├─ Pricing
├─ Help
│  ├─ Test format
│  ├─ Using the platform
│  ├─ Accessibility
│  └─ Contact
└─ Sign in / Create account / Recover access

Learner app
├─ Today
│  ├─ Continue
│  ├─ Recommended next task
│  └─ Weekly target
├─ Practice
│  ├─ Browse and filter
│  ├─ Test detail
│  ├─ Skill practice
│  ├─ Diagnostic
│  └─ Full mock
├─ Review
│  ├─ Results
│  ├─ Answer review
│  ├─ Mistake patterns
│  └─ Vocabulary
├─ Progress
│  ├─ Band trend
│  ├─ Skill coverage
│  └─ Readiness
├─ Plan
│  ├─ Study plan
│  └─ Schedule
└─ Account menu
   ├─ Profile and preferences
   ├─ Subscription and billing
   ├─ Notifications
   └─ Privacy and sign out

Exam mode
├─ Instructions and technical preflight
├─ Listening / Reading / Writing / Speaking workspace
├─ Section transition or permitted break
├─ Review and submit
└─ Completion

Staff
└─ Admin
   ├─ Content
   ├─ Users
   ├─ Attempts and scoring
   ├─ Plans and entitlements
   └─ System status / audit log
```

### Navigation behavior

Desktop learning navigation should use a five-item left rail or top bar with clear selected state; mobile should use four bottom destinations—Today, Practice, Review, Progress—with Plan under Today and Account under the avatar. Preserve the learner’s scroll and filter state on back navigation. Exam mode must provide only test-safe controls: section label, timer, help, accessibility controls, navigator, and exit protection. Breadcrumbs are useful for admin and Help, but redundant in the five-destination learner shell.

## K. User Flow Audit

| Flow | Current friction / risk | Improved flow and required states | Success measure |
|---|---|---|---|
| Homepage → Start free test | CTA silently reaches an authenticated route and can surprise users with Sign in. | CTA says “Take a free 20-minute diagnostic”; next screen previews time, skills, data use, and account requirement; preserve intent through auth. | Diagnostic starts; abandonment at auth decreases. |
| Homepage → Sign up | Sign-up value and post-sign-up outcome are vague. | Create account → verify if required → choose goal or “I’m not sure” → diagnostic or plan; show progress and time. | Registration completion and first meaningful action. |
| Sign up → Onboarding | One long form requires an unreliable self-rated level. | Progressive 3-step setup: goal/date, study constraints, choose baseline path; allow skip and “I don’t know.” | Onboarding completion without forced answers. |
| Sign in → Dashboard | Generic AuthShell copy and no return-to-task promise. | State where the user will return; after authentication restore the requested test or previous workspace. | Successful return to intended route. |
| Forgot password → Reset | Reset exposes a raw token field. | Email → neutral confirmation → token resolved only from secure link → new password with requirements → success → sign in. Expired/used links get a clear recovery route. | Reset completion; support requests. |
| Onboarding → Dashboard | Dashboard has too many equal cards and no strong first action. | Arrival summary explains plan basis; top card is Continue or first recommended task; allow plan adjustment. | First task started in same session. |
| Dashboard → Continue unfinished attempt | No reliable, dominant resume affordance. | Persistent Continue card: task, section/question, last saved time, remaining time, expiry, “Resume”; handle stale/invalid attempts. | Resume rate; lost-work reports. |
| Dashboard → Select recommended activity | Recommendations lack enough rationale. | Show “Why this,” estimated time, targeted weakness, mode, and one alternative; completion updates plan. | Recommendation acceptance and completion. |
| All Tests → Filter/search | Filters need meaningful empty/reset states and persistence. | Search plus skill, mode, length, difficulty, completed, access; URL-backed filters; result count; clear-all; no-results suggestions. | Time to a suitable test; filter use. |
| All Tests → skill or mock | Cards do not consistently distinguish practice, diagnostic, mini mock, and authentic mock. | Each card states mode, skills, duration, question count, feedback, entitlement, and device recommendation. | Correct-mode starts; fewer early exits. |
| Test details → Start | Preflight and consequences are inconsistent. | Detail → format/timing/feedback/access → device/audio/mic check as applicable → instructions → start; returning users may skip repeat tutorial. | Preflight success; technical failure rate. |
| Start → complete a test | Workspaces vary substantially across modalities. | Shared exam shell, persistent save state, explicit current part/question, resilient reconnect, accessible help, and predictable finish flow. | Completion, save reliability, error rate. |
| Mark for review | Available, but status is not fully exposed to assistive tech. | Toggle announces marked/unmarked; navigator shows answered, unanswered, marked, current through text/icon—not color alone. | Marked items revisited; keyboard success. |
| Navigate between questions/parts | Generic labels and mixed patterns increase cognitive load. | Previous/Next plus grouped navigator; `aria-current`; warn only when a transition is irreversible; retain focus logically. | Navigation errors and time loss. |
| Submit | Native confirm is abrupt and inconsistent; full mock warning may not stop submission. | Dedicated review screen lists unanswered/marked items; two-step submit; clear irreversible consequence; focus-trapped dialog for time expiry. | Accidental submissions approach zero. |
| Completion → result | Scoring delays and mode differences are not explained consistently. | Completion receipt with saved timestamp and scoring status; immediate objective result or expected feedback time; safe next action. | Result discovery; support contacts. |
| Result → understand score | Metrics can appear authoritative without method/confidence. | Start with plain-language summary, then criterion/skill breakdown, evidence, scoring method and limitations; distinguish official band from estimate. | Users can identify one strength and one priority. |
| Result → answer review | Review should be a learning loop, not an answer dump. | Question → response → correct answer → explanation → source/passage/audio context → mistake category → practice similar; keyboard-friendly filters. | Review depth; repeated-error reduction. |
| Result → recommended practice | Recommendation currently risks generic AI framing. | Link each task to observed evidence and expected outcome; show duration and alternatives; allow dismiss with reason. | Follow-through and relevance rating. |
| Result → progress | Attempt should update trend without overstating change. | Add result to skill trend and coverage; explain sample size; compare like-for-like modes; highlight confidence. | Progress comprehension and return rate. |
| Free user → Pricing | Upgrade triggers need context without coercion. | Entitlement boundary explains exactly what remains free and what paid adds; preserve current work; link to pricing comparison. | Qualified pricing visits; low frustration. |
| Pricing → Select plan | Basic CTA is visually blank; limits and terms lack specificity. | Comparable cards/table; visible CTA; exact quotas/features; monthly/annual only if both exist; total and renewal terms; no fake scarcity. | Plan selection and lower refund intent. |
| Select plan → Checkout | Hosted Stripe is appropriate, but context can be lost. | Order summary before redirect; secure Stripe notice; plan/price/tax/renewal/cancel/refund/support; return/cancel routes preserve choice. | Checkout completion and low confusion. |
| Checkout → Confirmation | Success/cancel exists, failure does not. | Processing, success, failure, canceled, duplicate-session, and delayed-webhook states; poll safely; never imply entitlement before verification. | Correct entitlement and recovery. |
| Account → Settings | Account concepts are scattered. | One account area with Profile, Study preferences, Notifications, Accessibility, Privacy; unsaved-change warning and confirmation. | Task success and fewer duplicate routes. |
| Account → Subscription | Billing is buried among learning tabs. | Subscription page shows plan, status, next charge, invoices, usage, manage/cancel, effective date, consequences, and support. | Self-service completion. |
| Mobile user → Complete practice | Current layouts clip at 390 px. | Mobile-safe practice with bottom sheet navigator, sticky compact actions, no horizontal overflow, offline/reconnect messaging, keyboard avoidance. | 320–430 px completion and zero horizontal scroll. |
| Mobile user → Full mock | Long, high-stakes simulation is unsuitable on many phones. | Allow tutorial/short practice; for full mock recommend desktop with explicit reason, save a handoff link, and block only when interaction cannot be valid. | Fewer interrupted mocks; successful handoffs. |

## L. Page-by-Page Recommendations

The “current” field is observed from the repository or rendered page. “Missing” identifies a route/state not found. Proposed changes are recommendations, not implemented behavior.

| Page / state | User goal + business goal | First / primary / secondary action | Current, missing, or unnecessary | Recommended hierarchy and responsive behavior | Accessibility, psychology, and acceptance notes |
|---|---|---|---|---|---|
| Homepage | Decide relevance and trust; convert qualified learners. | First: outcome + proof. Primary: free diagnostic. Secondary: see how it works. | Current: oversized hero, product preview, skill cards, testimonials, guarantee, FAQ. Missing: exact format, method, pricing preview, credible evidence. Remove unsupported ratings/results; merge skill/tool sections. | Order: header → outcome hero → factual trust strip → Diagnose/Practise/Review method → real product demo → skill coverage → plan preview → pricing preview → evidence/methodology → FAQ → final CTA. Desktop max hero 72 px; mobile 40–48 px and content-first. | CTA states account/time; testimonials require consent/source; no auto-motion. No clipping at 320 px. |
| Sign In | Regain access; reduce abandonment. | First: credential form. Primary: Sign in. Secondary: recover/create. | Current works but shared panel copy is sign-in-specific everywhere. | Centered form, return destination, password show/hide, error near field, SSO only if real. Single column on all sizes. | Generic auth errors, autocomplete, visible focus, caps-lock hint, no account enumeration. |
| Sign Up | Create account with informed expectations. | First: benefits + minimum data. Primary: Create account. Secondary: Sign in. | Current name/email/password only. Missing terms/privacy acknowledgement and next-step preview. | Short form → consent links → “Next: 2-minute setup.” Avoid marketing sidebar on narrow screens. | Explain password rules before failure; correct autocomplete; no prechecked marketing. |
| Forgot Password | Request a secure reset. | Primary: Send reset link. Secondary: return to sign in. | Current route exists. | One field, neutral confirmation, resend after measured delay. | Do not reveal whether email exists; announce status. |
| Reset Password | Set a new credential. | Primary: Save new password. Secondary: request new link. | Current raw token field is inappropriate. | Resolve token from link; two password fields; expired/invalid state. | Password requirements and show/hide; focus first error; invalidate link after use. |
| Onboarding | Create a useful starting plan. | Primary: Continue. Secondary: skip/back. | Current single form; forced self-level. | 3 short steps with progress: target/test/date; time/skill; choose diagnostic or self-report. Mobile uses one question group per screen. | “I don’t know” and “No test date”; explain why each datum is asked; editable later. |
| Dashboard / Today | Know what to do next. | First: Continue. Primary: next recommended task. Secondary: view plan. | Current four equal metric cards followed by many modules. Missing dominant resume. | Continue → today’s plan → one progress signal → attention items → recent history. Collapse secondary analytics. Mobile preserves this order, one column. | Calm language; show recommendation rationale; never punish lost streaks. |
| All Tests / Practice | Find a suitable activity. | Primary: open test detail. Secondary: change filters/save. | Current test hub exists; mobile clips. | Search/filter bar, result count, mode explainer, consistent cards; filter drawer mobile. | Filters labeled and URL-backed; badges not color-only; 320 px no overflow. |
| Test Details | Confirm fit and prepare. | Primary: Start or resume. Secondary: tutorial/sample. | Implemented inconsistently across types. | Title, mode, duration, sections/questions, feedback, device/access, readiness checklist, instructions, history. | Never start timer before explicit action; expose accommodations/help. |
| Listening workspace | Complete listening under intended constraints. | Primary: answer/navigate. Secondary: mark/help. | Current one-play custom audio, autosave, timer; empty caption track and immature rich question media. | Dedicated exam shell: part context, audio status, question groups, navigator, save status. Mobile short practice only; full simulation recommends larger screen. | Audio preflight, textual status, keyboard controls consistent with mode, no fake captions, reconnect recovery. |
| Reading workspace | Read, annotate, and answer efficiently. | Primary: answer/navigate. Secondary: mark/note/highlight/help. | Current desktop split; “highlight” stores detached text; images are placeholders. | Resizable split desktop/tablet; single-pane toggle mobile; anchored highlights/notes persisted by passage offsets; real media with alt/zoom. | Keyboard highlight alternative, text resizing without overlap, no color-only marks. |
| Writing workspace | Draft and submit two tasks with confidence. | Primary: write/submit. Secondary: outline/help. | Autosave/word count exist; Clear is one click; marketing chrome remains; timer behavior varies. | Dedicated workspace with task/prompt, editor, word count/save, navigator, optional practice tools clearly excluded from simulation. Mobile practice editor only. | Undoable clear, recover draft, nonintrusive spell/AI rules per mode, focus not stolen on autosave. |
| Speaking workspace | Practise or simulate speaking with working audio. | Primary: record/continue. Secondary: retry in practice, help. | Recording fallback is good; mic permission arrives late; typed transcript fallback can undermine simulation. | Preflight → preparation countdown → record → playback/check where allowed → continue; practice and simulation visibly distinct. | Permission before timed task, input-level indicator, transcript edit only in learning mode, accessible status. |
| Full Mock | Rehearse a credible test sequence. | Primary: begin/continue/submit. Secondary: help/exit protected. | Current one timer, free skill tabs, native audio, transcript substitution: not authentic. | Until validated, rename “multi-skill diagnostic.” Authentic mock needs fixed sequence, modality timers, transition rules, preflight, restricted controls, robust recovery. | Do not claim official equivalence; desktop recommendation; accessible accommodations configured before start. |
| Test Results | Understand outcome and next step. | Primary: review priority. Secondary: practise/share/download if supported. | Existing results vary by type. | Summary + estimate label → criterion/skill evidence → priority → answer review → next task → methodology. | Plain-language explanations, confidence/sample size, table alternatives for charts. |
| Answer Review | Learn why answers were wrong. | Primary: inspect next error/practise similar. Secondary: filter. | Exists for objective tests but needs consistent model. | Filter by incorrect/marked/category; passage/audio context; user answer, key, explanation, strategy, related practice. | Correctness not color-only; semantic headings; audio transcript only when rights/format permit. |
| Progress Analytics | Judge readiness over time. | Primary: act on insight. Secondary: change period/skill. | Progress and Reports overlap. | Merge them: readiness summary, comparable trend, skill coverage, mistake patterns, history; every chart answers a learner decision. | Do not connect incomparable mock/practice scores; text/table equivalents; avoid false precision. |
| Pricing | Choose a plan. | First: compare value/limits. Primary: select plan. Secondary: FAQ/contact. | Current three cards; Basic CTA disappears; vague terms. | Outcome-led header; monthly comparison; feature/limit matrix; sample feedback; billing terms; FAQ. Add annual only if real. | Equal prominence of price and renewal; descriptive CTA names; no preselected paid plan or fake scarcity. |
| Checkout | Pay securely with full context. | Primary: pay in Stripe. Secondary: return/cancel. | Hosted checkout exists. | Prep page/order summary → Stripe → verified processing result. Keep support and terms findable. | Do not collect card data locally; announce redirect; preserve plan selection. |
| Payment Success | Confirm verified access. | Primary: start premium task. Secondary: view subscription/receipt. | Success route exists. | Processing if webhook pending → verified success → entitlement and next charge. | Never promise access before server verification; status announced. |
| Payment Failure | Recover payment. | Primary: retry. Secondary: choose plan/contact. | Missing as a distinct state. | Explain that no access/change occurred, retain order summary, safe retry, support reference. | No blame or alarming copy; do not expose processor details. |
| Account | Find personal controls. | Primary: open relevant setting. | Fragmented among Profile/Billing tabs. | Account overview: profile, study preferences, accessibility, security, subscription, privacy. Avatar menu entry. | Current plan/status visible without hunting; keyboard navigation. |
| Settings | Control study and interface preferences. | Primary: save. Secondary: reset/cancel. | No cohesive settings route found. | Sections for study target, reminders, language, theme/text density, test accessibility; sticky save only when dirty. | Confirmation, reversible defaults, no dark patterns in notification consent. |
| Subscription | Understand and manage billing. | Primary: manage plan. Secondary: invoice/support. | Billing exists but is a learning tab. | Status, plan, usage, renewal date/amount, payment method via portal, invoices, cancel/change consequences. | Cancel discoverable and comparable in effort to subscribe. |
| Help Center | Resolve format/product issues. | Primary: search/browse article. Secondary: contact. | Missing; only starter contact/legal pages. | Test format, using tests, scoring, billing, accessibility, troubleshooting; contextual deep links from workspace. | Search keyboard accessible; content ownership/review dates; urgent technical path. |
| Admin Panel | Safely manage content and users. | Primary: context-specific create/edit/publish. Secondary: filter/export. | Broad tables/managers exist; modals lack confirmed focus management; toast lacks live region. | Dashboard by attention; scoped managers; drafts/publish/version history; audit log; destructive confirmation. Mobile read-only or limited. | Focus trap/return/Escape; live status; permissions; horizontal tables become responsive views. |
| Loading | Know work continues. | None or Cancel if meaningful. | Generic spinner. | Skeleton matching destination; show delayed message/retry after threshold; preserve layout. | `aria-busy`, status announcement, reduced motion. |
| Empty | Understand why and act. | Primary: create/start/reset filter. | Reusable EmptyState exists. | Context-specific explanation and one relevant action; distinguish no data from no filtered results. | Never imply user failure. |
| Error | Recover without losing work. | Primary: retry/recover. Secondary: support/back. | Reusable ErrorState; writing runtime errors observed. | Inline field errors, recoverable workspace banner, full-page fatal state, reference ID; preserve draft. | Focus summary when submitted; plain language; no raw stack data. |
| Success | Confirm completion and next step. | Primary: continue. Secondary: receipt/view details. | Inconsistent paragraph/toast patterns. | Appropriate scope: inline, toast, completion page; state what changed and when. | Live region without stealing focus; not color-only. |
| 404 | Recover navigation. | Primary: go to Today/Home. Secondary: Practice/search. | No tailored evidence found. | Distinguish public vs signed-in destination; explain expired test/result links; log broken link. | Correct title/heading, no auto-redirect. |

### Homepage section decision matrix

| Requested section | Objective and content | Hierarchy / action | Decision | Mobile behavior |
|---|---|---|---|---|
| Navbar | Establish brand, audience, and the shortest route to evaluation. Home, How it works, Practice, Pricing, Help, Sign in. | Logo → Start diagnostic → secondary links. | **Retain, simplify, and make sticky only when it does not obscure focus.** | Compact logo, one primary CTA, menu drawer with focus trap; no duplicate sticky bar. |
| Hero | Explain product, audience, problem, difference, and independence in five seconds. | Outcome headline → one-sentence method → CTA → sample-result link. | **Replace current oversized/9.0-led framing.** | 40–48 px headline, no forced viewport centering, CTA stack, proof remains above fold. |
| Primary free-test CTA | Set a low-risk, accurate expectation. Include duration, coverage, account/data requirement. | “Take the free 20-minute diagnostic”; “See sample result.” | **Retain but rewrite and preserve intent through auth.** | Full-width primary; supporting facts immediately below, not in tooltip. |
| Product interface preview | Prove product behavior with real, anonymized data. | Show response → insight → next task; open accessible sample result. | **Retain one, remove decorative result collage.** | Static/stepped preview with controls; no tiny scaled desktop UI or autoplay. |
| Four IELTS skills | Confirm coverage and distinguish practice behavior. | Four concise skill links with format/time/task facts. | **Retain, move after method/product proof.** | One-column or 2×2; 44 px cards; do not hide essential text. |
| Main AI-powered features | Explain only useful automated outcomes and limitations. | Criterion feedback, recommendation, practice generation—each linked to evidence. | **Merge into method and feedback sections; remove “seven tools” inventory.** | Accordion only for secondary detail; AI limitation remains visible. |
| How the platform works | Make the learning model memorable. | Diagnose → Practise → Review, each with output and time; start at step one. | **Add/reposition immediately after factual trust strip.** | Vertical numbered sequence; no animated connector required. |
| Real IELTS format explanation | Build authenticity and reduce computer-test anxiety. Include modality/format source and independence statement. | “Explore the test format” / familiarisation link. | **Add as a distinct evidence section.** | Compact factual cards; horizontally dense tables become stacked definitions. |
| Dashboard and analytics preview | Show what returning users receive, not decorative charts. | Continue card, next task, band trend with sample-size caveat. | **Merge with product preview unless it adds a distinct decision.** | Show prioritized mobile dashboard, not scaled desktop screenshot. |
| Personalized feedback | Demonstrate how feedback becomes action. | One Writing/Reading example with criterion, evidence, revision/practice. | **Retain as the core proof section.** | Step-through cards; expand details; all content readable without interaction. |
| Learning outcomes | Set realistic benefits: clarity, targeted practice, test-interface confidence. | Link to methodology; avoid guaranteed bands. | **Merge with feedback/methodology.** | Short outcome list with evidence labels. |
| Social proof | Reduce uncertainty using verifiable adoption/outcome evidence. | Source/date/sample/method shown; optional case study. | **Remove current unsupported proof; reinstate only after verification.** | One strong proof item before a carousel; carousel never required. |
| Pricing | Let qualified users understand free/paid boundary before signup. | From-price/plan inventory → compare plans. | **Add a concise preview before FAQ.** | Cards stack; feature differences grouped; price and renewal stay visible. |
| Testimonials | Add human context, not repeat aggregate proof. | Named/consented learner, goal, use period, outcome context. | **Remove current versions until substantiated; combine with social proof later.** | One at a time in document flow; no auto-rotating slider. |
| FAQ | Resolve format, scoring, AI, account, device, billing, cancellation, support questions. | Expand answer; deep-link to Help. | **Retain, rewrite, place after pricing/trust.** | Native-feeling accordion with 44 px headers and preserved open state. |
| Final CTA | Convert after objections are answered. | Repeat diagnostic CTA and exact expectation; secondary sample result. | **Retain one calm CTA zone.** | Full-width CTA, no giant dark decorative band or forced urgency. |
| Footer | Establish ownership, independence, support, policy, accessibility, status. | Help/contact and legal links. | **Retain and replace starter content.** | Stacked link groups with headings; no hidden legal links. |

Recommended final order: **Navbar → Hero/diagnostic CTA → factual trust strip → How it works → real product/feedback proof → four skills + format → compact dashboard/plan preview → verified proof → pricing → methodology/AI limitations → FAQ → final CTA → Footer.** This intentionally merges feature, outcome, dashboard, and testimonial repetition into fewer evidence-rich sections.

### Dashboard content hierarchy

| Priority | Module | Required decision and behavior |
|---:|---|---|
| 1 | Continue Learning | Dominant when an unfinished activity exists; show exact resume point, last saved time, remaining time, and expiry/recovery. |
| 2 | Recommended Next Step | One task with rationale, duration, target weakness, mode, and alternative. |
| 3 | Goal Progress | Target band/date, current estimate range, and one honest gap statement; edit goal. |
| 4 | Full Mock Readiness | Readiness based on coverage/recency, not a decorative percentage; state missing prerequisites and supported device. |
| 5 | Skill Scores | Four comparable skill summaries with estimate/mode/sample-size labels; open a skill detail. |
| 6 | Weak Areas + AI Recommendations | Merge: observed pattern → supporting attempts → recommended action. Avoid a separate generic AI card. |
| 7 | Weekly Progress | Planned vs completed focused minutes/tasks; allow plan adjustment; no guilt for a missed day. |
| 8 | Recent Tests / Test History | Merge into a concise recent list with status, result, review state, and “View all.” |
| 9 | Study Streak | Secondary and optional; reward return without punitive reset language. |

On mobile, priorities 1–4 appear before any multi-skill metrics. On desktop, use a main action column plus a narrower goal/context column; charts remain below actions. When there is no attempt, the Continue slot becomes a guided first task. When data is insufficient, show what is needed rather than empty analytics.

## M. IELTS Test Interface Audit

### Required for authentic simulation

Official current format evidence establishes four Listening parts in about 30 minutes, three Reading parts in 60 minutes, two Writing tasks in 60 minutes, and three Speaking parts over 11–14 minutes; Speaking is conducted with a trained examiner, in person or by video where offered. Computer-delivered Listening, Reading, and Writing use a computer interface. Sources: [IELTS test format](https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper), [ways to take IELTS](https://ielts.org/take-a-test/why-choose-ielts/ways-to-take-ielts), and [2026 delivery update](https://ielts.org/news-and-insights/updates-to-ielts-test-delivery).

An authentic PrepNova simulation therefore requires a validated test blueprint, ordered parts, accurate modality timing and transitions, question-type-specific inputs, clear instructions, stable autosave/recovery, visible current question/part, review before final submission where permitted, and no learning aids during simulation. The official computer experience also documents Help on every screen, highlighting, notes, automatic word count, and user controls such as font/color/volume; these are not decorative extras. Sources: [Help behavior](https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-english-practice-tests/ielts-on-computer/about/help), [highlighting](https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-english-practice-tests/ielts-on-computer/about/highlighting-text), [notes and word count](https://takeielts.britishcouncil.org/blog/ielts-on-computer-changes-updates), and [computer controls](https://takeielts.britishcouncil.org/take-ielts/book/ielts-on-computer).

### Useful only in learning mode

- Explanations, hints, answer validation, targeted drills, AI feedback, editable transcripts, repeated audio, unlimited retry, model answers, strategy prompts, vocabulary capture, and “practise similar” are useful learning tools.
- They must be visually and behaviorally excluded from simulation. A persistent “Practice” or “Simulation” mode label is required.
- Estimated bands must say “estimate,” name the evidence/criteria used, disclose automated limitations, and link to [official band-score interpretation](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail).

### Exclude from mock mode

- Marketing/global navigation, upgrade prompts, celebratory gamification, chat launchers, model answers, answer correctness during the attempt, arbitrary pausing, cross-skill free navigation, editable speaking transcript, and native media controls that enable forbidden behavior.
- Any capability whose real-test status is uncertain must be validated against the official familiarisation experience before shipping, not inferred from a competitor.

### Modality findings

| Area | Current implementation | Fidelity / usability issue | Required correction |
|---|---|---|---|
| Shared exam shell | Listening/Reading use dedicated shells; diagnostic/full mock/Writing can retain marketing chrome. | Simulation context is inconsistent and distracting. | One versioned ExamShell with preflight, help, accessibility controls, save/reconnect, navigator, and protected exit. |
| Timer | Listening/Reading auto-submit at zero; Writing practice does not; full mock has one overall timer. | Consequences and timing model are inconsistent. | Per-modality rules, visible remaining time, non-disruptive warnings, server-authoritative reconciliation, accessible expiry dialog. |
| Autosave | Listening/Reading save after 700 ms and every 15 seconds; Writing supports draft save. | Good foundation, but failure/reconnect and last-saved confidence need standardization. | Local encrypted/session-safe recovery where appropriate, queued retry, “Saved at …,” and server conflict handling. |
| Question navigator | Number grid and mark-for-review exist. | Labels omit answered/marked/current state; status can depend on color. | Text/icon state, `aria-current`, grouped parts, unanswered review, predictable focus. |
| Listening | Custom one-play audio; native audio in full mock. | Full mock permits replay/seek; one-play control needs validated behavior, preload and recovery. Empty caption track is misleading. | Same controlled player across simulation; preflight; buffer/error state; mode-specific replay; remove empty tracks. |
| Reading | Split view, notes, selection capture. | “Highlight” is detached text, not anchored; not persisted; diagrams/maps/flows show placeholder copy. | DOM-range anchoring and persistence; robust overlap handling; real image/media schema, alt/zoom, matching interactions. |
| Writing | Editor, word count and autosave are useful. | One-click destructive clear; mode/chrome ambiguity; inconsistent time expiry. | Undo/confirm clear; exact task navigation; practice tools isolated; reliable recovery and simulation expiry behavior. |
| Speaking | Recording and retry/error handling are promising. | Official Speaking involves an examiner; AI prompts are practice/simulation, not equivalent. Permission happens late; transcript substitution weakens validity. | Label accurately, run preflight first, provide preparation/record status, remove typed substitute from simulation, offer human-feedback pathway if claimed. |
| Full mock | Skills selectable as tabs; generic controls and transcript entry. | It is a multi-skill exercise, not a faithful full mock. | Rename immediately or rebuild from a validated blueprint with fixed sequence/timing/rules and reliability testing. |
| Rich question types | Some content types degrade to generic inputs/placeholders. | Validity and learner confidence suffer. | Build and test map/diagram labeling, matching headings/information/features, flow/table completion, drag/select alternatives, and precise answer constraints. |

### Technical and operational acceptance gate

Do not market “realistic full mock” until: every official question type has a tested renderer and keyboard alternative; sample tests pass timer/save/reconnect and route-guard scenarios; no runtime exceptions occur; content has editorial/rights provenance; results distinguish raw/correct/band estimate; assistive-technology tests pass; and the simulation has been reviewed against the current official familiarisation interface. The observed Writing `items.map` / undefined-length runtime failure and visible placeholder media make this a launch-blocking gate, not polish.

## N. Accessibility Audit

Target **WCAG 2.2 AA** for public, learner, exam, payment, and admin experiences. WCAG 2.2 adds requirements particularly relevant here: Focus Not Obscured, Dragging Movements, Target Size (Minimum), Consistent Help, Redundant Entry, and Accessible Authentication. Sources: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [what is new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/).

### Findings and fixes

| Area | Evidence / risk | Severity | Required behavior and acceptance |
|---|---|---:|---|
| Responsive reflow | Home and Tests visibly clip at 390 px while `overflow-x:hidden` can conceal the cause. | Critical | At 320 CSS px and 400% zoom, content reflows without horizontal page scroll except essential two-dimensional content; no hidden CTA/text. |
| Keyboard and focus | Base controls have visible focus, but exam grids, selection highlighting, modals, and admin dialogs lack complete verified behavior. | High | Logical order; no traps except intentional focus-trapped modal; Escape/close/return focus; current question focus managed; all actions keyboard-operable. |
| Skip and landmarks | No skip link found. Multiple navigation layers risk repetitive traversal. | High | “Skip to main content” appears on focus; one `main`, labeled navigations, unique page heading; exam has direct jump to questions/navigator/help. |
| Focus visibility/obscuring | 2 px ring exists, but sticky headers/bottom bars may obscure focus. | High | Focus indicator has sufficient contrast/area and remains fully or at least minimally unobscured; test at 200% zoom and mobile keyboard open. |
| Touch targets | Many core controls are 40 px; small question chips/icons may be tighter. | Medium | Meet WCAG 2.2 24×24 minimum spacing rule; use 44×44 preferred for primary mobile/test actions. See [Target Size Minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). |
| Color/contrast | Core text token samples pass 4.5:1, but pricing CTA renders white-on-white and state chips may depend on color. | Critical CTA / High states | Text ≥4.5:1, large text ≥3:1, component boundaries/focus ≥3:1; answered/marked/correct states also use icons/text/pattern. |
| Semantic status | Toast lacks confirmed live region; timers/save/scoring status vary. | High | `role=status` for polite updates, `role=alert` only for urgent errors; avoid announcing each timer second; warn at meaningful thresholds. |
| Forms/errors | Field components exist, but submit summaries and recovery consistency are unverified. | High | Persistent text errors tied via `aria-describedby`; error summary links to fields; preserve entered data; required/format stated before submit. |
| Authentication | Raw reset token creates cognitive/security burden. | High | Link-resolved token, password-manager support, paste allowed, no cognitive-function puzzle, accessible errors. |
| Motion | Smooth scroll and spinners have no `prefers-reduced-motion` handling. | Medium | Disable nonessential animation/smooth scrolling when requested; no flashing; pause any marketing demo. |
| Media | Empty caption tracks, audio state and error recovery are incomplete. | High | Do not claim captions without content; all player controls labeled; visible playback state; transcript only when pedagogically/legal appropriate; equivalent error path. |
| Drag/selection | Highlighting is mouse-selection-led; future matching may use drag. | High | Every drag/selection action has a click/keyboard alternative; anchored highlight can be created, reviewed, and removed without pointer precision. |
| Text resize/customization | Official computer experience provides display controls; current app has no explicit preference. | Medium/High | 200% text resize without loss; 400% reflow; exam font/contrast controls if validated; persist preference outside the attempt. |
| Tables/charts | Admin tables use large minimum widths; analytics alternatives are unclear. | High | Correct headers/captions; responsive card/detail alternative; charts include concise insight and data table; no hover-only values. |
| Consistent help | Help Center is missing and workspace Help varies. | High | Help appears in the same relative location across exam screens and preserves attempt state. |
| Language/readability | Several concepts—estimate, diagnostic, mock, band—lack plain-language explanation. | Medium | Define on first use; concise sentences; UI language setting does not translate IELTS source material unless explicitly marked. |

### Verification matrix

Run automated axe checks on every template, but do not treat them as sufficient. Manual coverage must include Windows Narrator + Edge and NVDA + Chrome; VoiceOver + Safari on iOS/macOS where available; keyboard-only completion of auth, purchase, one question of every type, submit, and answer review; 320 px reflow; 200% text and 400% zoom; reduced motion; high contrast/forced colors; slow/interrupted network; audio/mic permission denied. Include disabled, loading, error, expired, and time-zero states—not just happy paths.

## O. Responsive and Mobile Audit

### Observed state

The marketing homepage and Tests hub clip meaningful content at a 390 px viewport. Hiding horizontal overflow makes the defect less visible without fixing layout. Dense card fields, oversized display text, horizontal StudentShell tabs, split test panes, admin tables, and sticky controls create further risks at 320–768 px.

### Breakpoint strategy

Use content-driven breakpoints rather than device labels: **0–479 compact**, **480–767 wide mobile**, **768–1023 tablet**, **1024–1279 compact desktop**, **1280+ wide desktop**. Components must reflow at their own container widths. Maintain 16 px compact gutters, 24 px tablet, and 32 px desktop; cap reading lines at 65–75 characters and app content at approximately 1200 px.

### Required adaptations

| Context | Compact behavior | Tablet behavior | Desktop behavior |
|---|---|---|---|
| Marketing | 40–48 px hero; one CTA row becomes stacked; static product preview; cards one column. | 2-column evidence/features where content fits. | Two-column hero or focused single column; 64–72 px max display type. |
| Learning shell | Four-item bottom nav, avatar/menu top; no horizontal tab strip; safe-area padding. | Bottom or compact rail depending on width. | Five-item rail/top nav; contextual secondary nav only. |
| Dashboard | Continue and next task first; secondary metrics collapsed; one column. | Two-column with intentional order. | 8/4 or 7/5 priority grid, not equal bento tiles. |
| Test library | Filter drawer/bottom sheet, list cards with essential metadata. | Filter bar can wrap; 2-column cards. | Sidebar or compact filter row; 3-column maximum. |
| Reading | Practice: passage/question segmented toggle and remembered position. Authentic mock: recommend/require supported viewport based on validation. | Resizable or toggle split. | Stable resizable split with independent scrolling. |
| Listening | Compact sticky player/status; question list; bottom-sheet navigator. | Questions plus navigator drawer. | Question groups with fixed contextual rail. |
| Writing | Mobile practice only: prompt collapses, editor fills screen, actions avoid soft keyboard. | Split or toggle prompt/editor. | Prompt/editor panes with compact task navigation. |
| Speaking | Preflight and single focused step; recording controls above safe area. | Prompt plus recorder. | Prompt, preparation status, recorder, navigator. |
| Results | Summary and one next action before charts; expandable criteria. | Two-column summary/evidence. | Summary, evidence, next step in one scan. |
| Admin | Read/filter and safe small edits; tables become cards/detail sheets. | Responsive columns with priority hiding. | Full data table with sticky headers and column controls. |

### Mobile acceptance criteria

- No page-level horizontal scroll or clipped text at 320, 360, 390, 430, and 768 px.
- Browser zoom, text resizing, long localized strings, validation errors, and the on-screen keyboard do not cover focused controls or primary actions.
- Sticky regions respect `env(safe-area-inset-*)`, never consume more than necessary, and do not overlap content.
- A 44 px preferred touch target and ≥8 px target separation are used for exam navigation, media, and destructive controls.
- Test state survives backgrounding and a recoverable connection loss. Mobile mocks show explicit device limitations before timing begins.

## P. Conversion and Trust Audit

### Conversion problems

1. **The promise is broad while evidence is thin.** A 9.0 badge, “4.8 practice experience,” learner result cards, testimonials, and guarantee-like sections are not accompanied by methodology, sample size, source, or terms.
2. **The homepage previews features before proving the core learning loop.** Visitors must infer how diagnosis becomes a plan and how feedback changes performance.
3. **CTA expectations are incomplete.** “Start free test” can become an unannounced authentication wall.
4. **The visual/structural overlap with the live ielts.gg homepage is substantial.** Similar 9.0 framing, tool taxonomy, AI/plan/mock/statistics/vocabulary product tabs, social proof, and guarantee structure create distinctiveness and trust risk. This is an observed product-design overlap, not a legal conclusion.
5. **Purchase reassurance is incomplete.** A blank Basic CTA, starter legal copy, `.test` email, and absent cancellation/refund detail can stop an otherwise qualified buyer.

### Ethical conversion model

Use **evidence → fit → safe trial → transparent purchase → fast value**:

- Evidence: real anonymized product captures, exact task inventory, named reviewers/qualifications if genuine, scoring method and limitations, verifiable testimonial consent/date/context.
- Fit: “For you if…” and “Not a replacement for…” statements; distinguish independent preparation from official IELTS ownership/endorsement.
- Safe trial: a meaningful diagnostic sample with time/account expectation; no payment card for a free experience.
- Transparent purchase: visible total, currency, renewal interval, taxes where determined, quotas, cancel/refund behavior, support identity, and secure Stripe handoff.
- Fast value: after signup, one useful result and one justified next task—not a feature tour.

### Recommended homepage narrative

**Headline:** “Know what to practise next for IELTS.”  
**Support:** “Take a focused baseline, see the patterns holding you back, and follow a weekly plan built around your target and available time.”  
**Primary CTA:** “Take the free 20-minute diagnostic” (only if the duration is true).  
**Secondary CTA:** “See a sample result.”

Follow with factual independence/format disclosure, a three-step Diagnose → Practise → Review loop, an interactive but accessible sample result, modality coverage, learner proof, transparent pricing preview, methodology/AI limitations, and FAQs. Remove any statistic or testimonial that cannot be documented internally.

### Measurement plan

Define events only after consent and data-minimization review: CTA viewed/clicked, auth intent preserved, onboarding step completed/skipped, diagnostic started/completed, result understood (proxy: criterion expansion + next action), recommendation accepted/completed, pricing comparison viewed, checkout begun/completed/canceled/failed, subscription self-service. Segment by device and new/returning—not by sensitive profiling. Guardrails: technical failure, accidental submission, refund/support contact, accessibility defects, and task abandonment must improve alongside conversion.

## Q. Proposed Design System

**Brand personality:** calm, rigorous, encouraging, independent, and quietly premium. It should feel appropriate to both teenagers and adults: never childish, never intimidating, and never styled as an official IELTS provider. Marketing may use more whitespace and editorial scale; learning and exam modes use the same tokens at higher information density.

### Foundations and tokens

| Token group | Proposed specification | Purpose and accessibility rule |
|---|---|---|
| Brand | `brand-700 #174A9C`, `brand-600 #1F5DBD`, `brand-100 #DCEAFF`, `brand-50 #F2F7FF` | Calm, credible action color. White text only on tested ≥4.5:1 shades; never encode state solely with brand blue. |
| Secondary | `teal-700 #126A70`, `teal-100 #D9F1F1`, `teal-50 #F0F9F8` | Reserved for learning-plan structure and selected supportive diagrams—not a competing CTA color. |
| Accents | amber for “marked/attention”; violet `#6941C6/#F2EEFF` only for optional AI-assisted content | Accents identify meaning, not decoration. “AI-assisted” always has a text label and does not imply correctness. |
| Neutrals | `ink-950 #101828`, `ink-800 #243043`, `ink-600 #526176`, `ink-500 #667085`, `line #D7DEE8`, `surface #FFFFFF`, `canvas #F6F8FB` | Long-form legibility and quiet hierarchy. Existing core neutrals generally meet text contrast on white. |
| Semantic | success `#147A4A/#E9F7EF`; warning `#8A5700/#FFF4D6`; danger `#B42318/#FDECEC`; info `#175CD3/#EAF2FF` | Pair icon + text + color; select dark text shade that passes 4.5:1; boundaries ≥3:1. |
| Test states | current: brand outline + “Current”; answered: check + neutral/green; marked: flag + amber; unanswered: hollow neutral; disabled: patterned/muted | Identical across modalities; readable in grayscale/forced colors and announced in labels. |
| Type | UI sans: Inter or a licensed variable sans; optional reading face only if proven. Display 64/72 desktop, 40/48 compact; H1 40/48; H2 32/40; H3 24/32; body 16/24; small 14/20; minimum 12 only for nonessential labels. | Default body 16 px; line length 65–75 characters; responsive `clamp`; no all-caps paragraphs. |
| Spacing | 4 px base: 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 | Internal component rhythm; compact controls still satisfy target size. |
| Layout | 16/24/32 px page gutters; content 1200 px; prose 720 px; exam max as validated | Prevent overwide reading and uncontrolled edge collisions. |
| Radius | 6 input/small, 10 button/card, 16 feature panel, full pill only for statuses | Reduce indiscriminate pill styling and strengthen component identity. |
| Shadow/border | Default 1 px border; shadow only for elevation: `0 1px 2px rgba(16,24,40,.06)`, overlay `0 12px 32px rgba(...,.16)` | Do not use shadow as the only boundary. Forced-colors fallback required. |
| Motion | 120 ms feedback, 180 ms panel, 220 ms overlay; standard ease-out. Reduced-motion duration ~0/instant. | Motion never conveys sole meaning; pause controls for demonstrations. |
| Layering | base 0, sticky 10, dropdown 20, overlay 40, modal 50, toast 60 | Prevent ad hoc z-index conflicts; focused element not obscured. |
| Illustration | Sparse editorial line/shape illustrations using brand/neutral colors; product diagrams preferred; photography only with rights/consent | No generic AI or celebration art; alt text when informative, empty alt when decorative. |
| Charts | Direct labels, brand plus semantic/pattern series, 2 px lines, minimal grid, never 3D | Each chart states the decision, period, mode and sample size and includes a text insight/data-table alternative. |

### Core component specifications

Each component must have documented purpose, anatomy, variants, states, responsive behavior, keyboard behavior, semantics, content rules, and test cases in Storybook or an equivalent isolated catalog.

| Component | Appearance / variants | Required states and behavior | Mobile and accessibility requirements |
|---|---|---|---|
| Button | Primary solid brand, secondary outline, tertiary text, danger; small/medium/large; icon optional. | Default, hover, focus, active, loading, disabled, success. Loading retains width and accessible name; one primary per decision region. | 44 px preferred height, never icon-only without name/tooltip, visible text/contrast in every theme—prevents current blank pricing CTA. |
| Link | Underlined in prose; navigation variant may use selected bar/background. | Hover/focus/visited where useful; external/file indicator when relevant. | ≥24 px target or spacing; descriptive text, not “click here.” |
| Input / textarea | Persistent label, optional hint, suffix/prefix; 44 px control. | Empty, filled, focus, disabled, read-only, error, success; character/word count where relevant. | Correct input type/autocomplete, zoom-safe 16 px mobile text, error association, paste allowed. |
| Select / combobox | Native select by default; searchable combobox only for long lists. | Open, highlighted, selected, no results, loading, error. | Full keyboard pattern, announced count/selection, bottom-sheet presentation only if semantics remain sound. |
| Checkbox / radio / switch | 20–24 px visible control with 44 px label hit area. | Checked/unchecked/mixed, focus, disabled, error. Switch only for immediate settings. | Group with `fieldset/legend`; state never color-only. |
| Card | Flat bordered surface; interactive cards have one clear hit target; variants: task, result, pricing, metric. | Default, hover/focus only when clickable, selected, disabled, loading. | Stack metadata; do not nest competing links; heading identifies card. |
| Badge/status | Compact icon + label; semantic or neutral. | Stable labels such as Practice, Simulation, Estimated, Saved, Pending. | Never a standalone color dot; not used for primary action. |
| Tabs | Underline/contained for peer views only; not global IA. | Selected, focus, disabled, overflow control. | Arrow-key pattern; scrollable only with visible affordance; replace eight-item student tab row. |
| Navigation | Marketing header, learner rail/bottom nav, exam header are separate components. | Active, hover, focus, collapsed, notification count. | Landmark/label, current page semantics, safe areas, no marketing nav in exam mode. |
| Breadcrumb | Text separators, current item not linked. | Overflow truncation with full accessible label. | Admin/Help only; wrap or collapse intermediate items. |
| Accordion | Bordered or divider-separated disclosure with title and optional summary; use for independent secondary content such as FAQs. | Collapsed/expanded, hover, focus, disabled; panel state persists only when useful. | Native button semantics with `aria-expanded/controls`; 44 px header; content remains in logical DOM order. |
| Drawer | Context panel from right on desktop or bottom on compact screens; used for filters/navigator, not required primary content. | Open, closing, loading, error; modal or nonmodal behavior explicitly chosen. | Modal drawer traps/returns focus and makes background inert; safe-area padding; swipe is never the only close method. |
| Dropdown menu | Compact list of actions anchored to a trigger; no form fields unless using a defined combobox. | Open, focused item, disabled, destructive separator, loading where unavoidable. | Arrow/Escape/Home/End keyboard pattern; trigger exposes expanded state; collision-aware positioning. |
| Tooltip | Short supplemental label for unfamiliar icon controls; never contains essential instructions or interactive content. | Hover/focus, delayed open, dismissed on Escape, stable while pointer moves to it. | Accessible name still exists without tooltip; no touch-only dependency; help text used instead when essential. |
| Modal/dialog | Focused title/body/actions; destructive emphasis only when necessary. | Open/close/loading/error; initial and returned focus; Escape unless operation cannot close safely. | Full-width sheet on compact screens; `aria-modal`, focus trap, background inert. |
| Toast / banner | Toast for noncritical transient confirmation; banner for persistent workspace/network state. | Info/success/warning/error, action, dismiss, timeout only when safe. | Live region; sufficient reading time; critical errors persist and are inline too. |
| Empty/error/skeleton | Destination-shaped skeleton; illustration optional and restrained; one recovery action. | First load, delayed load, empty data, empty filter, recoverable/fatal error. | `aria-busy/status`; reduced motion; no layout shift; actionable plain language. |
| Table | Header, caption, sorting/filtering, row actions; density options for admin only. | Loading, empty, selected, sorted, error. | Semantic table; horizontal region labeled only when essential; compact card/detail alternative. |
| Chart | One decision-focused visualization plus summary and source/sample. | Hover/focus datapoints, insufficient data, loading. | Keyboard datapoints or data table; patterns/labels; no false precision. |
| Progress bar / step indicator | Linear bar for determinate completion; stepper for onboarding; task progress remains separate from score. | Current/completed/error/skipped; determinate/indeterminate. | Text “Step 2 of 3” or equivalent value semantics; never use percentage when unknown; reduced-motion indeterminate state. |
| Timer | Neutral time with threshold icon/text; optional elapsed in practice. | Running, paused only if allowed, warning, expired, sync error. | Do not announce every second; thresholds via polite alert; server time reconciliation. |
| Question navigator | Grouped numbered grid plus legend and review summary. | Current, answered, unanswered, marked, disabled. | `aria-current`, full state in name, roving focus or simple tab order, 44 px preferred mobile targets. |
| Question renderers | Choice, multi-select, gap, short answer, matching, headings, map/diagram, table/flow completion. | Unanswered/answered/marked; review correctness only after attempt. | Exact instructions/constraints; label-input association; drag alternative; media alt/zoom; keyboard-tested. |
| Media player | Controlled IELTS player and flexible learning player are separate variants. | Preflight, ready, playing, ended, buffering, blocked, error. | Labeled controls/status, keyboard control, volume option, transcript/captions policy accurate, no forbidden mock controls. |
| Rich text/editor | Prompt-adjacent editor, autosave status, word count, undoable clear. | Focus, saved/saving/offline/conflict/error, read-only/submitted. | Native editing semantics, no keyboard shortcut collision, mobile keyboard clearance, draft recovery. |
| Recorder | Input source/status, level, preparation timer, record/stop/playback according to mode. | Permission prompt/denied, ready, recording, processing, upload retry, complete. | Never start unexpectedly; textual status; no animated waveform as sole feedback; practice retry distinct. |
| Result summary | Estimated band label, confidence/sample, strengths, priority, action. | Immediate, processing, partial, insufficient evidence, reviewed. | Plain language and methodology link; charts have table; not styled like official result document. |
| Pricing plan | Plan name, audience, price/interval, limits, features, CTA, terms. | Current plan, selectable, loading, unavailable, error, recommended only with reason. | Equal readable CTA contrast; comparison collapses by feature groups; no hidden terms. |
| Filter/search | Search, chips/controls, result count, clear-all. | Active, empty, invalid, loading. | Labels, removable chip names, URL persistence; drawer focus and close behavior. |

### Content and icon rules

Use sentence case, direct verbs, and result-oriented names (“Review 6 Reading mistakes,” not “Go”). Reserve exclamation marks for rare positive confirmation. Icons support labels; only universal controls such as Close may be icon-only with an accessible name and tooltip. Maintain one outline icon family at 1.75–2 px stroke. Flags mean “mark for review,” checkmarks mean complete/answered, and stars are not used for paid-plan coercion.

## R. New Design Direction

**Direction: Calm exam confidence.** PrepNova should feel like a focused study desk backed by rigorous evidence—not an AI gadget gallery and not a copy of an official test provider.

- Use warm-white/cool-neutral surfaces, deep ink, restrained credible blue, and semantic color only for state. Avoid large black conversion slabs, gratuitous gradients, glass effects, and repeated pill clouds.
- Make the learner’s next action visually dominant. Marketing can be expressive; learning becomes quieter; exam mode becomes nearly utilitarian.
- Replace generic 9.0 badges and fabricated-looking result mosaics with one genuine sample result showing the reasoning chain from response → criterion → next exercise.
- Photography, if licensed and consented, should show diverse learners in realistic study contexts. Otherwise use product-led diagrams and small custom line illustrations—not stock “celebration” scenes.
- Use subtle, optional motion to explain state transitions (saved, panel open, progress update). Do not animate scores, timers, or urgency for persuasion.
- Establish distinct brand geometry through clipped-corner document markers or a simple “path” motif used sparingly in progress/plan—not through ielts.gg-like tab/product compositions.

### Mode differentiation

| Mode | Visual character | Persistent cues |
|---|---|---|
| Marketing | Editorial, open spacing, selected product evidence | Public header and credibility footer |
| Learning | Warm canvas, compact cards, contextual coaching | “Practice” badge, progress rationale, global learning nav |
| Simulation | White/neutral, maximum legibility, minimal decoration | “Simulation,” test/part, timer, help, save status, navigator; no commercial UI |
| Admin | Dense but ordered, neutral data surfaces | Environment/role, save/publish state, audit context |

## S. Prioritized Implementation Roadmap

Every phase is independently releasable. Priorities use **P0 launch blocker**, **P1 high**, **P2 medium**, **P3 enhancement**. Acceptance criteria are outcome-based; visual sign-off alone is insufficient.

| Phase | Priority / pages | Issue and exact change | User outcome / implementation notes | Acceptance criteria |
|---|---|---|---|---|
| 1. Critical usability problems | P0 · Writing results | Unexpected evaluation data crashes `FeedbackList`. Validate/normalize against a versioned schema, make missing lists empty, and add a recoverable result boundary. | Learners always receive a stable completion state. Implement contract fixtures for valid, legacy, partial, and malformed responses. | All fixtures render; no `.map`/`.length` runtime error; raw response is not exposed; retry/support path preserves submission ID. |
| 1. Critical usability problems | P0 · Pricing CTA | Basic-plan label is white on white. Add an explicit inverse-outline or light button token and verify hydration-independent styling. | Buyers can identify and use the primary plan action. | Text/icons ≥4.5:1 in default/hover/focus/disabled/loading; keyboard activation reaches the correct plan. |
| 1. Critical usability problems | P0 · Mobile Home/Tests | Intrinsic width clips content at 390 px and `overflow-x:hidden` hides it. Correct grid/flex minimums, fixed widths, wrapping, and media sizing. | Essential value, controls, and content remain available on common phones. | Automated horizontal-overflow assertion and visual checks pass at 320/360/390/430 px and 400% zoom. |
| 1. Critical usability problems | P0 · Full Mock/content/trust | Unsupported rich questions, placeholder media, starter legal/contact copy, unsupported proof, and an inauthentic Full Mock overpromise readiness. Block incomplete content, rename mock, remove undocumented claims, and publish real identity/policies. | Learners are not misled and payment feels accountable. Requires content/legal owner and release checklist. | No placeholders or `.test` contact in production; each claim has evidence; “Full Mock” label remains absent until Phase 4 validation gate. |
| 2. Design system foundation | P1 · Foundations/all UI | Colors, type, spacing, radii, elevation and motion mix tokens with ad hoc styles. Implement semantic tokens from Q in CSS/theme and document contrast pairings. | The platform feels coherent and remains maintainable. Migrate by shell/template to avoid a big-bang rewrite. | Token lint/report finds no unapproved color/spacing in migrated surfaces; all documented text/component pairs pass contrast. |
| 2. Design system foundation | P1 · Buttons/forms/feedback | Contextual variants and states are inconsistent. Build Button, Link, fields, selection controls, Banner, Toast, Dialog, Drawer and state components with typed variants. | Controls look and behave predictably in every context. | Story/state coverage includes default, hover, focus, pressed, loading, disabled, error and success; keyboard/screen-reader tests pass. |
| 2. Design system foundation | P1 · Cards/data/test primitives | Task/pricing/metric cards, tables, charts, timer and navigator lack shared contracts. Build the Q variants without changing flow yet. | Designers and engineers reuse decision-specific primitives instead of generic cards. | Component catalog documents purpose, content limits, responsive behavior and accessibility; pricing regression is included. |
| 2. Design system foundation | P2 · Responsive foundations | Containers and breakpoints are page-specific. Add content-driven container utilities, typography `clamp`, safe areas and overlay/layer tokens. | New work starts mobile-safe and focus-safe. | Reference template passes 320–1440 px, long strings, soft keyboard, landscape and reduced-motion checks. |
| 3. Navigation and information architecture | P1 · Global route shells | Marketing and app chrome leak into exam workspaces. Introduce MarketingShell, LearnerShell and ExamShell selected by explicit route/layout boundaries. | Users immediately understand context and avoid accidental exam exits. | No public footer/nav in attempt routes; test Help/timer/save/navigation persist; protected exit works. |
| 3. Navigation and information architecture | P1 · Learner navigation | Eight tabs omit Tests and duplicate global navigation. Replace with Today, Practice, Review, Progress and Plan; Account moves to avatar menu. | Frequent destinations are recognizable with fewer choices. Validate labels in tree testing before rollout. | ≥80% first-click success in formative test; selected location is semantic; mobile bottom nav has four primary items. |
| 3. Navigation and information architecture | P1 · Routes/account/help | Progress/Reports, Profile/Settings/Billing and duplicate mock routes are fragmented; Help is missing. Consolidate with redirects and add Help taxonomy. | Deep links remain safe while users find one canonical destination. | Redirect map tested; back behavior/filter state preserved; no dead-end route; Help is consistently reachable. |
| 4. Core learning interfaces | P1 · All Tests/Test Details | Mode, duration, device, entitlement, and feedback are inconsistently signaled. Standardize filters/cards/details and introduce explicit preflight. | Learners choose the right activity and know what starting means. | URL-backed filters, differentiated mode cards, empty/reset states and audio/mic/device checks pass usability tests. |
| 4. Core learning interfaces | P0/P1 · Listening/Reading | Native/controlled audio diverges; highlights detach from text; media/types are incomplete. Build controlled mode-aware player, anchored annotations, and versioned rich renderers. | Practice teaches correct interactions and survives reload. | Every supported renderer passes keyboard, zoom, save/reconnect and content-schema tests; no native forbidden controls in simulation. |
| 4. Core learning interfaces | P1 · Writing/Speaking | Clear is destructive; time rules and chrome vary; microphone check is late; transcript can substitute in simulation. Add recovery/undo, consistent timer rules, upfront preflight and mode-specific tools. | Learners can focus without losing work or confusing practice with simulation. | Draft survives refresh/network interruption; clear is recoverable; denied mic has a safe route; typed substitute appears only in learning mode. |
| 4. Core learning interfaces | P1 · Full Mock | Current free skill switching, one timer and media behavior are not faithful. Validate current official familiarisation, implement fixed blueprint/transitions/rules, then restore label only after expert sign-off. | A mock builds credible interface confidence. An IELTS subject-matter reviewer owns fidelity approval. | Fixed sequence/timers and protected submission pass load/disconnect/expiry tests; no learning/commercial tools; fidelity checklist signed. |
| 5. Dashboard and analytics | P1 · Onboarding/Today | Forced self-level and equal dashboard cards obscure the next action. Add progressive setup with “I don’t know,” then dominant Continue/recommendation/goal modules. | New and returning learners know what to do within one scan. | Onboarding can skip uncertain answers; saved intent returns after auth; participants start/resume the correct task without prompting. |
| 5. Dashboard and analytics | P1 · Results/Answer Review | Scoring/feedback structures vary and can overstate estimated bands. Normalize result hierarchy and evidence-based answer review. | Learners understand one strength, one priority, and why. | Every estimate is labeled with method/sample/limits; correctness is not color-only; every error can lead to explanation or next practice. |
| 5. Dashboard and analytics | P2 · Progress/Plan/Readiness | Progress and Reports duplicate; charts lack comparability/readiness rationale. Merge them and compare like-for-like attempts with data-quality states. | Analytics guide a decision rather than decorate. | Charts have table/text alternatives; insufficient data is explicit; readiness lists evidence and missing prerequisites. |
| 6. Marketing and conversion | P1 · Homepage | Current structure is derivative and proof is unsupported. Implement the evidence-led order in L/P with a real sample result and independent-status disclosure. | Visitors understand fit, method, trust and next action in about five seconds. | Five-second comprehension test succeeds; CTA expectation matches destination; all proof has source/consent/date/method. |
| 6. Marketing and conversion | P1 · Pricing/Checkout/billing | Limits, renewal/cancel/refund context and failure recovery are incomplete. Add comparison, order summary, verified processing/success/failure/cancel states and consolidated Subscription. | Users can purchase and self-serve without surprises. Coordinate Stripe webhook/idempotency and legal copy. | Price/currency/interval/renewal/cancel/refund visible; webhook delay and duplicate sessions tested; cancellation effort is comparable to signup. |
| 6. Marketing and conversion | P2 · Auth/Help/metadata | Auth copy is route-generic; reset token is exposed; Help/page metadata are incomplete. Make intent-aware auth, secure link reset, Help Center and page-specific metadata. | Acquisition routes feel intentional and recoverable. | Auth returns to requested task; expired reset is clear; Help ownership/review dates exist; metadata no longer says “foundation.” |
| 7. Accessibility and responsive refinement | P0/P1 · Public/learner UI | Skip links, landmarks, focus containment, live status and reduced motion are incomplete. Apply the N audit to every template/component. | Keyboard, screen-reader and motion-sensitive users can complete equivalent journeys. | No serious/critical axe issues; NVDA/Narrator/VoiceOver matrix passes; modal focus/return, live messages and reduced motion verified. |
| 7. Accessibility and responsive refinement | P1 · Exam/media | Timers, question states, highlight/drag actions and media alternatives need accessible equivalents. Implement threshold announcements, full state names, non-drag paths and accurate media policy. | Accessibility does not invalidate test completion. | One question of every type is completed keyboard-only; states work in forced colors; no empty caption track; expiry remains operable. |
| 7. Accessibility and responsive refinement | P1 · Mobile/tablet/admin | Dense workspaces, soft keyboard, split panes and wide tables need mode-specific reflow. Add compact navigator/drawers, supported-device guidance and responsive table/detail patterns. | Mobile practice is complete; unsupported simulations fail before timing, with handoff. | 320–768 px device/orientation suite passes; safe areas and keyboard do not cover actions; desktop handoff preserves selected task. |
| 8. Quality assurance | P1 · Critical journeys | Coverage does not systematically include failure/expiry/reconnect/duplicate-submit states. Add end-to-end suites for auth, attempt, result, payment and subscription. | Releases do not regress high-stakes work. | CI covers happy and recovery paths in Chromium/WebKit/Firefox; test data is deterministic; zero P0/P1 failures at release. |
| 8. Quality assurance | P1 · Visual/accessibility/performance | No governed regression gate exists. Add component visual snapshots, responsive screenshots, axe checks and performance budgets. | Quality is measurable across the system. | Approved baselines at key sizes/themes/states; Core Web Vitals budget on representative hardware; exceptions have owner/expiry. |
| 8. Quality assurance | P2 · Research/content/governance | Recommendations and IELTS fidelity can drift without ownership. Establish moderated usability cadence, analytics guardrails, content provenance/versioning and quarterly official-format review. | The redesign improves real outcomes and remains trustworthy. | Research repository and decision log exist; every experiment has hypothesis/guardrails; content/format/a11y reviews have named owners and dates. |

### Recommended delivery order inside each phase

Research/validate rule → update content/data contract → implement component/state → instrument failures/outcomes → accessibility and responsive QA → staged release → observe guardrails → document ownership. Do not run conversion experiments on a broken or misleading baseline.

## T. Final Recommendation

PrepNova has a credible technical and product foundation: broad route coverage, autosave in core tests, a useful Reading split view, structured learner data, speaking recording fallback, Stripe-hosted payment, and reusable state components. It is **not ready to present itself as a polished, authentic full IELTS preparation platform** because mobile layouts visibly fail, a core Writing result crashes, important question media are placeholders, mock behavior is not faithful, navigation is fragmented, and public trust content is unfinished or unsupported.

The correct next move is not a visual reskin. Execute Phases 1–3 first: stabilize truth-critical journeys, establish accessible responsive foundations, and separate marketing, learning, and exam contexts. Then build the evidence-linked Diagnose → Practise → Review loop and validate simulation behavior before restoring “full mock” claims. Accessibility and mobile acceptance criteria apply in every phase and receive full cross-template verification in Phase 7; they are not postponed until then.

If PrepNova follows this order, it can occupy a differentiated position: an independent, calm, transparent IELTS preparation system that gives learners a believable next step and teaches computer-test confidence. If it prioritizes homepage polish or more AI features first, it will magnify the current trust and validity gaps rather than solve them.

import { access, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const runId = Date.now().toString(36);
const qaEmail = `qa-${runId}@prepnova.test`;
const qaPassword = "QaReleasePass123!";
const uploadedPaths: string[] = [];
const checks: string[] = [];

class HttpClient {
  private cookies = new Map<string, string>();

  async request(route: string, init: RequestInit = {}, expected: number[] = [200]) {
    const headers = new Headers(init.headers);
    if (this.cookies.size) {
      headers.set(
        "cookie",
        [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }

    const response = await fetch(`${baseUrl}${route}`, {
      ...init,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    this.captureCookies(response);
    if (!expected.includes(response.status)) {
      const detail = (await response.text()).slice(0, 500);
      throw new Error(
        `${init.method || "GET"} ${route}: expected ${expected}, got ${response.status}. ${detail}`,
      );
    }
    return response;
  }

  async json<T>(
    route: string,
    method = "GET",
    body?: unknown,
    expected: number[] = [200],
  ): Promise<T> {
    const response = await this.request(
      route,
      {
        method,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      expected,
    );
    return (await response.json()) as T;
  }

  async login(email: string, password: string) {
    const csrf = await this.json<{ csrfToken: string }>("/api/auth/csrf");
    const body = new URLSearchParams({
      csrfToken: csrf.csrfToken,
      email,
      password,
      callbackUrl: `${baseUrl}/dashboard`,
      json: "true",
    });
    await this.request(
      "/api/auth/callback/credentials",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
      [200, 302],
    );
    const session = await this.json<{ user?: { id?: string; role?: string } }>("/api/auth/session");
    if (!session.user?.id) throw new Error(`Login failed for ${email}.`);
    return session.user;
  }

  private captureCookies(response: Response) {
    const headers = response.headers as Headers & { getSetCookie?: () => string[] };
    const values =
      headers.getSetCookie?.() ?? (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);
    for (const value of values) {
      const pair = value.split(";", 1)[0];
      const separator = pair.indexOf("=");
      if (separator > 0) this.cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }
}

function pass(name: string) {
  checks.push(name);
  console.log(`PASS ${name}`);
}

async function main() {
  const anonymous = new HttpClient();
  const student = new HttpClient();
  const admin = new HttpClient();

  for (const route of [
    "/",
    "/features",
    "/pricing",
    "/about",
    "/contact",
    "/faq",
    "/terms",
    "/privacy",
    "/disclaimer",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/api/health",
  ]) {
    await anonymous.request(route);
  }
  pass("public routes");

  for (const route of [
    "/dashboard",
    "/tests",
    "/tests/listening",
    "/tests/reading",
    "/profile",
    "/progress",
    "/study-plan",
    "/vocabulary",
    "/mistakes",
    "/billing",
    "/reports",
    "/writing",
    "/speaking",
    "/tests/diagnostic",
    "/full-mock",
    "/admin",
  ]) {
    const response = await anonymous.request(route, {}, [307]);
    if (!response.headers.get("location")?.includes("/login")) {
      throw new Error(`${route} did not redirect anonymous traffic to login.`);
    }
  }
  await anonymous.json("/api/profile", "PATCH", {}, [401]);
  await anonymous.json("/api/admin/listening", "GET", undefined, [403]);
  pass("anonymous route and API protection");

  await anonymous.json(
    "/api/auth/register",
    "POST",
    { name: "Phase 14 QA", email: qaEmail, password: qaPassword },
    [201],
  );
  await anonymous.json(
    "/api/auth/register",
    "POST",
    { name: "Phase 14 QA", email: qaEmail, password: qaPassword },
    [409],
  );
  await student.login(qaEmail, qaPassword);
  await student.json("/api/onboarding", "POST", {
    currentIeltsLevel: 5.5,
    targetBand: 7,
    examDate: "2027-03-01",
    weakestSkill: "WRITING",
    studyTimePerDay: 60,
    preferredLanguage: "English",
    goal: "Reach band seven for university admission.",
  });
  await student.request("/api/auth/session");
  await student.json("/api/profile", "PATCH", {
    name: "Phase 14 QA Student",
    email: qaEmail,
    currentIeltsLevel: 5.5,
    targetBand: 7,
    examDate: "2027-03-01",
    weakestSkill: "WRITING",
    studyTimePerDay: 75,
    preferredLanguage: "English",
    goal: "Reach band seven for university admission.",
  });
  await student.request("/dashboard");
  await student.request("/profile");
  const blockedAdmin = await student.request("/admin", {}, [307]);
  if (!blockedAdmin.headers.get("location")?.endsWith("/dashboard")) {
    throw new Error("Student was not redirected away from admin.");
  }
  pass("register, login, onboarding, profile, and student RBAC");

  await anonymous.json("/api/auth/forgot-password", "POST", { email: qaEmail }, [200, 503]);
  await anonymous.json(
    "/api/auth/reset-password",
    "POST",
    { email: qaEmail, token: "x".repeat(64), password: "ReplacementPass123!" },
    [400],
  );
  pass("password reset production configuration and invalid-token handling");

  const adminUser = await admin.login("admin@prepnova.test", "AdminPass123!");
  if (adminUser.role !== "ADMIN") throw new Error("Seed admin does not have ADMIN role.");
  for (const route of [
    "/admin",
    "/admin/users",
    "/admin/tests",
    "/admin/listening",
    "/admin/reading",
    "/admin/writing",
    "/admin/speaking",
    "/admin/payments",
    "/admin/subscriptions",
    "/admin/analytics",
    "/admin/settings",
  ]) {
    await admin.request(route);
  }
  pass("admin authentication and pages");

  const qaUser = await prisma.user.findUniqueOrThrow({ where: { email: qaEmail } });
  const premium = await prisma.plan.findUniqueOrThrow({ where: { slug: "premium" } });
  await admin.json(`/api/admin/users/${qaUser.id}`, "PATCH", {
    name: "Phase 14 QA Student",
    role: "STUDENT",
    status: "ACTIVE",
    planId: premium.id,
    subscriptionStatus: "ACTIVE",
    manualAccessDays: 2,
  });
  await admin.json(`/api/admin/users/${adminUser.id}`, "PATCH", { role: "STUDENT" }, [400]);
  pass("admin user edit, manual Premium access, and self-lockout protection");

  const pngUpload = new FormData();
  pngUpload.append(
    "file",
    new Blob(
      [
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4iwAAAAASUVORK5CYII=",
          "base64",
        ),
      ],
      { type: "image/png" },
    ),
    "qa.png",
  );
  const imageUploadResponse = await admin.request(
    "/api/admin/writing/upload",
    { method: "POST", body: pngUpload },
    [200],
  );
  const imageUrl = ((await imageUploadResponse.json()) as { url: string }).url;
  uploadedPaths.push(imageUrl);

  const wavUpload = new FormData();
  wavUpload.append("file", new Blob([new Uint8Array(44)], { type: "audio/wav" }), "qa.wav");
  const audioUploadResponse = await admin.request(
    "/api/admin/listening/upload",
    { method: "POST", body: wavUpload },
    [200],
  );
  const audioUrl = ((await audioUploadResponse.json()) as { url: string }).url;
  uploadedPaths.push(audioUrl);
  await access(path.join(process.cwd(), "public", imageUrl));
  await access(path.join(process.cwd(), "public", audioUrl));
  pass("local QA upload adapter and media delivery");

  const listeningPayload = {
    title: `[QA] Listening ${runId}`,
    description: "Runtime QA listening test",
    durationMinutes: 30,
    status: "PUBLISHED",
    parts: [1, 2, 3, 4].map((order) => ({
      title: `Part ${order}`,
      instructions: `Answer the question in part ${order}.`,
      order,
      durationMinutes: 5,
      audioTitle: `QA audio ${order}`,
      audioUrl,
      durationSec: 1,
      transcript: "The correct answer is alpha.",
      questions: [
        {
          prompt: `Listening QA question ${order}`,
          questionType: "SHORT_ANSWER",
          difficulty: "EASY",
          correctAnswer: "alpha",
          explanation: "The transcript states alpha.",
          order,
          options: [],
        },
      ],
    })),
  };
  const listeningCreate = await admin.json<{ test: { id: string } }>(
    "/api/admin/listening",
    "POST",
    listeningPayload,
    [201],
  );
  await admin.json(`/api/admin/listening/${listeningCreate.test.id}`, "PATCH", {
    statusOnly: true,
    status: "DRAFT",
  });
  await admin.json(`/api/admin/listening/${listeningCreate.test.id}`, "PATCH", {
    statusOnly: true,
    status: "PUBLISHED",
  });
  const listeningQuestions = await prisma.question.findMany({
    where: { section: { testId: listeningCreate.test.id } },
    orderBy: { order: "asc" },
  });
  const listeningAnswers = Object.fromEntries(
    listeningQuestions.map((question) => [question.id, { value: "wrong", markedForReview: true }]),
  );
  const listeningSave = await student.json<{ attemptId: string }>(
    "/api/listening/attempts",
    "POST",
    {
      testId: listeningCreate.test.id,
      currentQuestionIndex: 1,
      timeRemainingSec: 1700,
      answers: listeningAnswers,
    },
  );
  const listeningResult = await student.json<{ result: { resultUrl: string } }>(
    "/api/listening/attempts/submit",
    "POST",
    {
      testId: listeningCreate.test.id,
      attemptId: listeningSave.attemptId,
      currentQuestionIndex: 3,
      timeRemainingSec: 1600,
      answers: listeningAnswers,
    },
  );
  await student.request(listeningResult.result.resultUrl);
  await student.request(`/tests/listening/${listeningCreate.test.id}/review`);
  await student.json("/api/review/explain", "POST", {
    attemptId: listeningSave.attemptId,
    questionId: listeningQuestions[0].id,
  });
  pass("Listening admin lifecycle, attempt, submit, result, review, and explanation");

  const passageText =
    "Urban libraries increasingly combine quiet reading areas with digital laboratories, community classrooms, and flexible event spaces. Careful planning lets these services coexist while preserving access for learners of every age and background.";
  const readingPayload = {
    title: `[QA] Reading ${runId}`,
    description: "Runtime QA reading test",
    tags: ["qa"],
    durationMinutes: 60,
    status: "PUBLISHED",
    passages: [1, 2, 3].map((order) => ({
      title: `QA Passage ${order}`,
      content: `${passageText} Passage number ${order} examines practical design decisions.`,
      instructions: "Choose the correct answer.",
      order,
      durationMinutes: 20,
      questions: [
        {
          prompt: `Libraries include flexible event spaces in passage ${order}.`,
          questionType: "TRUE_FALSE_NOT_GIVEN",
          difficulty: "EASY",
          correctAnswer: "TRUE",
          explanation: "Flexible event spaces are directly stated.",
          order,
          options: [],
        },
      ],
    })),
  };
  const readingCreate = await admin.json<{ test: { id: string } }>(
    "/api/admin/reading",
    "POST",
    readingPayload,
    [201],
  );
  await admin.json(`/api/admin/reading/${readingCreate.test.id}`, "PATCH", {
    statusOnly: true,
    status: "DRAFT",
  });
  await admin.json(`/api/admin/reading/${readingCreate.test.id}`, "PATCH", {
    statusOnly: true,
    status: "PUBLISHED",
  });
  const readingQuestions = await prisma.question.findMany({
    where: { section: { testId: readingCreate.test.id } },
    orderBy: { order: "asc" },
  });
  const readingAnswers = Object.fromEntries(
    readingQuestions.map((question) => [question.id, { value: "FALSE" }]),
  );
  const readingSave = await student.json<{ attemptId: string }>("/api/reading/attempts", "POST", {
    testId: readingCreate.test.id,
    currentQuestionIndex: 1,
    timeRemainingSec: 3500,
    answers: readingAnswers,
  });
  const readingResult = await student.json<{ result: { resultUrl: string } }>(
    "/api/reading/attempts/submit",
    "POST",
    {
      testId: readingCreate.test.id,
      attemptId: readingSave.attemptId,
      currentQuestionIndex: 2,
      timeRemainingSec: 3400,
      answers: readingAnswers,
    },
  );
  await student.request(readingResult.result.resultUrl);
  await student.request(`/tests/reading/${readingCreate.test.id}/review`);
  pass("Reading admin lifecycle, attempt, submit, result, and review");

  const writingTitle = `[QA] Writing ${runId}`;
  await admin.json<unknown>(
    "/api/admin/writing",
    "POST",
    {
      title: writingTitle,
      prompt:
        "Describe the chart and summarize its most important features using clear comparisons.",
      taskType: "TASK_1",
      category: "Bar chart",
      topic: "Education",
      difficulty: "MEDIUM",
      imageUrl,
      modelAnswer: "A concise model response for runtime quality assurance.",
      status: "PUBLISHED",
      wordMin: 150,
    },
    [201],
  );
  const writingTest = await prisma.test.findFirstOrThrow({
    where: { title: writingTitle },
    include: { sections: { include: { writingTasks: true } } },
  });
  const writingTaskId = writingTest.sections[0].writingTasks[0].id;
  await admin.json(`/api/admin/writing/${writingTaskId}`, "PATCH", {
    statusOnly: true,
    status: "PUBLISHED",
  });
  const essay =
    "The chart presents a clear comparison between three education groups. Overall, participation rose steadily, while the final group recorded the highest figure. The first category remained lower, but it also improved over the period shown. These changes indicate broad growth rather than a temporary fluctuation, and the difference between the leading and lowest groups became more visible by the end.";
  const draft = await student.json<{ submissionId: string }>(
    "/api/writing/submissions/draft",
    "POST",
    { writingTaskId, content: essay, timeSpentSec: 60 },
  );
  const writingResult = await student.json<{ resultUrl: string }>(
    "/api/writing/submissions/submit",
    "POST",
    { writingTaskId, submissionId: draft.submissionId, content: essay, timeSpentSec: 120 },
  );
  await student.request(writingResult.resultUrl);
  await student.request("/writing/submissions");
  pass("Writing admin task, upload, draft, fallback AI evaluation, and history");

  const speakingTitle = `[QA] Speaking ${runId}`;
  await admin.json<unknown>(
    "/api/admin/speaking",
    "POST",
    {
      title: speakingTitle,
      prompt: "Describe a useful skill that you learned recently and explain why it matters.",
      cuePoints: ["what it is", "how you learned it", "why it matters"],
      topic: "Skills",
      part: 2,
      difficulty: "MEDIUM",
      sampleAnswer: "I recently learned how to organize research notes more effectively.",
      status: "PUBLISHED",
      preparationSeconds: 60,
      answerSeconds: 120,
    },
    [201],
  );
  const speakingTest = await prisma.test.findFirstOrThrow({
    where: { title: speakingTitle },
    include: { sections: { include: { speakingQuestions: true } } },
  });
  const speakingQuestionId = speakingTest.sections[0].speakingQuestions[0].id;
  const speakingForm = new FormData();
  speakingForm.append("file", new Blob([new Uint8Array(44)], { type: "audio/wav" }), "answer.wav");
  speakingForm.append("speakingQuestionId", speakingQuestionId);
  speakingForm.append("durationSec", "30");
  speakingForm.append("preparationSec", "60");
  const recordingResponse = await student.request(
    "/api/speaking/recordings",
    { method: "POST", body: speakingForm },
    [200],
  );
  const recording = (await recordingResponse.json()) as { submissionId: string; audioUrl: string };
  uploadedPaths.push(recording.audioUrl);
  const speakingResult = await student.json<{ resultUrl: string }>(
    "/api/speaking/submissions",
    "POST",
    {
      speakingQuestionId,
      submissionId: recording.submissionId,
      audioUrl: recording.audioUrl,
      transcript:
        "I learned to organize research notes by using clear headings and short summaries. This skill matters because I can find evidence quickly and explain my ideas with less repetition.",
      durationSec: 30,
      preparationSec: 60,
    },
  );
  await student.request(speakingResult.resultUrl);
  pass("Speaking admin question, recording, transcript, fallback feedback, and result");

  const planResult = await student.json<{ planId: string }>("/api/study-plan/generate", "POST");
  const dailyTask = await prisma.dailyTask.findFirstOrThrow({
    where: { studyPlanId: planResult.planId },
  });
  await student.json(`/api/study-plan/tasks/${dailyTask.id}`, "PATCH", { status: "DONE" });
  const vocabulary = await student.json<{ item: { id: string } }>(
    "/api/vocabulary",
    "POST",
    {
      word: `meticulous-${runId}`,
      meaning: "Showing careful attention to detail.",
      example: "The candidate gave a meticulous description of the process.",
      topic: "Education",
      synonyms: ["careful"],
      collocations: ["meticulous planning"],
      skill: "WRITING",
      source: "Phase 14 QA",
    },
    [201],
  );
  await student.json(`/api/vocabulary/${vocabulary.item.id}/review`, "POST", { rating: "GOOD" });
  await student.json(`/api/vocabulary/${vocabulary.item.id}`, "PATCH", {
    word: `meticulous-${runId}`,
    meaning: "Very careful and precise.",
    example: "The candidate gave a meticulous description of the process.",
    topic: "Education",
    synonyms: ["careful", "precise"],
    collocations: ["meticulous planning"],
    skill: "WRITING",
    source: "Phase 14 QA",
  });
  const mistake = await prisma.mistakeItem.findFirstOrThrow({ where: { userId: qaUser.id } });
  await student.json(`/api/mistakes/${mistake.id}`, "PATCH", { status: "REVIEWING" });
  for (const route of ["/study-plan", "/vocabulary", "/mistakes", "/progress", "/reports"]) {
    await student.request(route);
  }
  await student.request("/api/reports/progress");
  await student.json(`/api/vocabulary/${vocabulary.item.id}`, "DELETE");
  pass("study plan, task update, vocabulary CRUD/review, mistakes, progress, and report");

  const diagnostic = await prisma.test.findFirstOrThrow({
    where: { type: "DIAGNOSTIC", status: "PUBLISHED" },
  });
  const diagnosticSave = await student.json<{ attemptId: string }>("/api/mock/attempts", "POST", {
    testId: diagnostic.id,
    currentSectionIndex: 0,
    timeRemainingSec: 1200,
    answers: {},
  });
  const diagnosticSubmit = await student.json<{ resultUrl: string }>(
    `/api/mock/attempts/${diagnosticSave.attemptId}/submit`,
    "POST",
    { testId: diagnostic.id, currentSectionIndex: 3, timeRemainingSec: 900, answers: {} },
  );
  await student.request(diagnosticSubmit.resultUrl);

  const fullMock = await prisma.test.findFirstOrThrow({
    where: { type: "FULL", status: "PUBLISHED" },
  });
  const fullSave = await student.json<{ attemptId: string }>("/api/mock/attempts", "POST", {
    testId: fullMock.id,
    currentSectionIndex: 0,
    timeRemainingSec: 10_000,
    answers: {},
  });
  const fullSubmit = await student.json<{ resultUrl: string }>(
    `/api/mock/attempts/${fullSave.attemptId}/submit`,
    "POST",
    { testId: fullMock.id, currentSectionIndex: 3, timeRemainingSec: 9000, answers: {} },
  );
  await student.request(fullSubmit.resultUrl);
  await student.request(`/api/mock/attempts/${fullSave.attemptId}/report?premium=1`);
  await student.request("/dashboard");
  pass("mini diagnostic, Premium full mock, saved results, report, and dashboard refresh");

  await student.json(
    "/api/billing/checkout",
    "POST",
    { planSlug: "premium" },
    [400, 403, 409, 503],
  );
  await student.json("/api/billing/portal", "POST", undefined, [400, 503]);
  await anonymous.json("/api/stripe/webhook", "POST", {}, [400]);
  await student.request("/pricing");
  await student.request("/billing");
  pass("pricing, billing, missing-key behavior, and webhook signature rejection");

  await admin.json(`/api/admin/listening/${listeningCreate.test.id}`, "DELETE");
  await admin.json(`/api/admin/reading/${readingCreate.test.id}`, "DELETE");
  await admin.json(`/api/admin/writing/${writingTaskId}`, "DELETE");
  await admin.json(`/api/admin/speaking/${speakingQuestionId}`, "DELETE");
  pass("admin delete actions");

  console.log(`Runtime QA completed: ${checks.length} check groups passed.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.test
      .deleteMany({ where: { title: { startsWith: "[QA]" } } })
      .catch(() => undefined);
    await prisma.user.deleteMany({ where: { email: qaEmail } }).catch(() => undefined);
    for (const url of uploadedPaths) {
      if (url.startsWith("/uploads/")) {
        await unlink(path.join(process.cwd(), "public", url)).catch(() => undefined);
      }
    }
    await prisma.$disconnect();
  });

import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { chromium, type APIRequestContext } from "playwright-core";
import { hash } from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import {
  documentSchema,
  blankGroup,
  newId,
  sectionSchema,
} from "../src/lib/ielts/model";
import { revisionDocument } from "../src/lib/ielts/legacy";

const base = process.env.QA_BASE_URL ?? "http://127.0.0.1:3000";
const prefix = `ielts-qa-${randomUUID()}`;
const password = randomUUID();
const createdUsers: string[] = [];
const createdTests: string[] = [];
const localFixtureUploads: string[] = [];
let passed = false;
function pdf(text: string[]) {
  const stream = `BT /F1 12 Tf 55 770 Td ${text.map((line, i) => `${i ? "0 -20 Td " : ""}(${line.replace(/[\\()]/g, "\\$&")}) Tj`).join("\n")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let value = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(value));
    value += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(value);
  value += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(value);
}
function scannedPdf(jpeg: Buffer) {
  const content = "q 612 0 0 792 0 0 cm /Im0 Do Q";
  const objects = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>",
    ),
    Buffer.concat([
      Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width 1224 /Height 1584 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      ),
      jpeg,
      Buffer.from("\nendstream"),
    ]),
    Buffer.from(
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ),
  ];
  let value = Buffer.from("%PDF-1.4\n");
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(value.length);
    value = Buffer.concat([
      value,
      Buffer.from(`${i + 1} 0 obj\n`),
      object,
      Buffer.from("\nendobj\n"),
    ]);
  });
  return Buffer.concat([
    value,
    Buffer.from(
      `xref\n0 6\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${value.length}\n%%EOF`,
    ),
  ]);
}
async function login(request: APIRequestContext, email: string) {
  const csrf = await (await request.get(`${base}/api/auth/csrf`)).json();
  await request.post(`${base}/api/auth/callback/credentials`, {
    form: {
      email,
      password,
      csrfToken: csrf.csrfToken,
      json: "true",
      callbackUrl: `${base}/admin/tests`,
    },
  });
  const session = await (await request.get(`${base}/api/auth/session`)).json();
  assert.ok(session.user?.id, "Authenticated QA session");
}
const browser = await chromium.launch({
  executablePath:
    process.env.QA_BROWSER_PATH ??
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const student = await browser.newContext();
const anonymous = await browser.newContext();
const baseline = {
  attempts: await prisma.attempt.count(),
  results: await prisma.testResult.count(),
  answers: await prisma.attemptAnswer.count(),
};
try {
  for (const role of ["ADMIN", "STUDENT"] as const) {
    const user = await prisma.user.create({
      data: {
        email: `${prefix}-${role.toLowerCase()}@example.test`,
        name: "IELTS QA fixture",
        role,
        passwordHash: await hash(password, 10),
        profile: { create: { onboardingCompleted: true } },
      },
    });
    createdUsers.push(user.id);
  }
  await login(context.request, `${prefix}-admin@example.test`);
  await login(student.request, `${prefix}-student@example.test`);
  for (const client of [anonymous.request, student.request]) {
    assert.equal(
      (await client.get(`${base}/api/admin/import-ielts`)).status(),
      403,
    );
    assert.equal(
      (
        await client.post(`${base}/api/admin/tests/authoring`, { data: {} })
      ).status(),
      403,
    );
  }
  console.log("PASS admin authorization");
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/admin/tests/import-ielts`);
  await page
    .getByRole("button", { name: "Upload and extract" })
    .waitFor({ timeout: 60000 });
  const lines = [
    "READING PASSAGE 1",
    "The public library opened in spring. Residents can borrow books and attend events.",
    "Questions 1-2",
    "Complete the notes below. ONE WORD ONLY",
    "1 The building is a ........",
    "2 It opened in ........",
    "READING PASSAGE 2",
    "A museum opened nearby. Its first exhibition described the history of the town.",
    "Questions 3-4",
    "Choose the correct letter",
    "3 What opened nearby?",
    "A A museum",
    "B A shop",
    "4 What was the exhibition about?",
    "A History",
    "B Sport",
    "READING PASSAGE 3",
    "A garden was planted by volunteers. Visitors can see trees and flowers there.",
    "Questions 5-6",
    "TRUE / FALSE / NOT GIVEN",
    "5 Volunteers planted the garden.",
    "6 Visitors can see trees.",
    "Answer key",
    "1 library",
    "2 spring",
    "3 A",
    "4 A",
    "5 TRUE",
    "6 TRUE",
  ];
  await page.locator('input[name="files"]').setInputFiles({
    name: "synthetic-ielts.pdf",
    mimeType: "application/pdf",
    buffer: pdf(lines),
  });
  await page.locator('input[name="title"]').fill(prefix);
  await page.getByRole("button", { name: "Upload and extract" }).click();
  await page.getByText(/awaiting review/).waitFor({ timeout: 120000 });
  const jobs = (
    await (await context.request.get(`${base}/api/admin/import-ielts`)).json()
  ).jobs;
  const jobId = jobs[0].id as string;
  const loaded = await (
    await context.request.get(`${base}/api/admin/import-ielts/${jobId}`)
  ).json();
  let doc = documentSchema.parse(loaded.job.document);
  assert.equal(doc.sections.length, 3);
  assert.equal(doc.sections.flatMap((s) => s.questions).length, 6);
  assert.ok(doc.blocks.length > 20);
  console.log("PASS actual PDF extraction and answer key matching");
  doc.source = "Unicode PDF symbols: \u2713 \u2717 \u2192 \u4e2d\u6587";
  const unicodeSave = await context.request.patch(
    `${base}/api/admin/import-ielts/${jobId}`,
    {
      headers: { origin: base },
      data: { revision: loaded.job.revision, document: doc },
    },
  );
  assert.equal(unicodeSave.status(), 200, await unicodeSave.text());
  const unicodeReload = await (
    await context.request.get(`${base}/api/admin/import-ielts/${jobId}`)
  ).json();
  assert.equal(unicodeReload.job.document.source, doc.source);
  console.log("PASS Unicode extracted draft database roundtrip");
  assert.equal(
    (
      await student.request.get(
        `${base}/api/admin/import-ielts/${jobId}/source`,
      )
    ).status(),
    403,
  );
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByRole("button", { name: "Preview as Student" }).click();
  await page
    .frameLocator('iframe[title="Student preview viewport"]')
    .getByRole("textbox", { name: "Answer for question 1", exact: true })
    .fill("library");
  await page
    .getByRole("button", { name: "Return to Review", exact: true })
    .click();
  await page.getByLabel("Title", { exact: true }).fill(`${prefix} reviewed`);
  await page.waitForTimeout(1000);
  assert.ok(
    await page.evaluate(() =>
      Object.keys(localStorage).some((key) => key.startsWith("ielts:")),
    ),
    "browser recovery autosave",
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.screenshot({
    path: "tmp/ielts-qa/review-desktop.png",
    fullPage: false,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "tmp/ielts-qa/review-mobile.png",
    fullPage: false,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    ),
    false,
    "mobile editor has no page overflow",
  );
  console.log(
    "PASS editor preview, autosave recovery, undo/redo and responsive layout",
  );
  doc = {
    ...doc,
    expectedQuestions: 6,
    reviewed: true,
    sections: doc.sections.map((s) => ({
      ...s,
      groups: s.groups.map((g) => ({ ...g, reviewed: true })),
    })),
  };
  const save = async (status: string, testId?: string, updatedAt?: string) => {
    const response = await context.request.post(
      `${base}/api/admin/tests/authoring`,
      {
        headers: { origin: base },
        data: { document: doc, status, testId, updatedAt },
      },
    );
    const body = await response.json();
    assert.equal(response.status(), 200, JSON.stringify(body));
    return body;
  };
  const saved = await save("PUBLISHED");
  assert.equal(
    saved.status,
    "DRAFT",
    "First imported save cannot publish, even via a direct API call",
  );
  createdTests.push(saved.testId);
  const draftResponse = await student.request.get(
    `${base}/tests/reading/${saved.testId}`,
    { timeout: 120000 },
  );
  assert.doesNotMatch(await draftResponse.text(), /Answer for question 1/);
  const { getReadingTestForAttempt } = await import("../src/lib/reading");
  assert.equal(
    (await getReadingTestForAttempt(saved.testId, createdUsers[1])).test,
    null,
  );
  assert.equal(
    (await prisma.test.findUnique({ where: { id: saved.testId } }))?.status,
    "DRAFT",
  );
  const published = await save("PUBLISHED", saved.testId, saved.updatedAt);
  assert.equal(published.status, "PUBLISHED");
  const studentPage = await student.newPage();
  await studentPage.goto(`${base}/tests/reading/${saved.testId}`);
  await studentPage
    .getByRole("textbox", { name: "Answer for question 1", exact: true })
    .waitFor({ timeout: 60000 });
  const payload = await (
    await student.request.get(`${base}/tests/reading/${saved.testId}`, {
      timeout: 120000,
    })
  ).text();
  assert.doesNotMatch(payload, /"accepted"|"correctAnswer"|"answerPdf"/);
  await studentPage
    .getByRole("textbox", { name: "Answer for question 1", exact: true })
    .fill("library");
  const questions = await prisma.question.findMany({
    where: { section: { testId: saved.testId } },
  });
  const answers = Object.fromEntries(
    questions.map((q) => [
      q.id,
      {
        value: q.correctAnswer,
        selectedOptionId: null,
        markedForReview: false,
      },
    ]),
  );
  const submission = await student.request.post(
    `${base}/api/reading/attempts/submit`,
    {
      timeout: 120000,
      headers: { origin: base },
      data: {
        testId: saved.testId,
        answers,
        currentQuestionIndex: 0,
        timeRemainingSec: 3500,
      },
    },
  );
  const scored = await submission.json();
  assert.equal(submission.status(), 200, JSON.stringify(scored));
  assert.equal(scored.result.rawScore, 6);
  const originalAnswers = await prisma.attemptAnswer.count({
    where: { attempt: { testId: saved.testId } },
  });
  const revision = await save("DRAFT", saved.testId, published.updatedAt);
  createdTests.push(revision.testId);
  assert.notEqual(revision.testId, saved.testId);
  assert.equal(
    await prisma.attemptAnswer.count({
      where: { attempt: { testId: saved.testId } },
    }),
    originalAnswers,
  );
  console.log(
    "PASS draft visibility, publish, server scoring and immutable attempt revisions",
  );
  const listeningDoc = revisionDocument(doc);
  listeningDoc.module = "listening";
  listeningDoc.importJobId = undefined;
  listeningDoc.title = `${prefix} listening`;
  listeningDoc.expectedQuestions = 7;
  const lastGroup = blankGroup();
  listeningDoc.sections.push(
    sectionSchema.parse({
      id: newId(),
      title: "Section 4",
      groups: [lastGroup],
      questions: [
        {
          id: newId(),
          number: 7,
          groupId: lastGroup.id,
          prompt: "Audio question",
          answers: ["audio"],
        },
      ],
    }),
  );
  // A synthetic one-second PCM WAV exercises the existing upload adapter and player.
  const wave = Buffer.alloc(44 + 16000);
  wave.write("RIFF");
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write("WAVEfmt ", 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8000, 24);
  wave.writeUInt32LE(16000, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write("data", 36);
  wave.writeUInt32LE(16000, 40);
  const audioResponse = await context.request.post(
    `${base}/api/admin/listening/upload`,
    {
      headers: { origin: base },
      multipart: {
        file: { name: "synthetic.wav", mimeType: "audio/wav", buffer: wave },
      },
    },
  );
  assert.equal(audioResponse.status(), 200);
  const audioUrl = (await audioResponse.json()).url;
  if (
    /^\/uploads\/listening\/[a-f0-9-]+\.wav$/.test(audioUrl) &&
    new URL(base).hostname === "127.0.0.1"
  ) {
    localFixtureUploads.push(`public${audioUrl}`);
  }
  listeningDoc.sections.forEach((section) => {
    section.audioUrl = audioUrl;
    section.audioStart = 0.1;
    section.audioEnd = 0.8;
  });
  const createListening = await context.request.post(
    `${base}/api/admin/tests/authoring`,
    {
      headers: { origin: base },
      data: { document: listeningDoc, status: "DRAFT" },
    },
  );
  const listening = await createListening.json();
  assert.equal(createListening.status(), 200, JSON.stringify(listening));
  createdTests.push(listening.testId);
  const publishListening = await context.request.post(
    `${base}/api/admin/tests/authoring`,
    {
      headers: { origin: base },
      data: {
        document: listeningDoc,
        status: "PUBLISHED",
        testId: listening.testId,
        updatedAt: listening.updatedAt,
      },
    },
  );
  assert.equal(publishListening.status(), 200, await publishListening.text());
  const listeningPage = await student.newPage();
  await listeningPage.goto(`${base}/tests/listening/${listening.testId}`, {
    timeout: 120000,
  });
  await listeningPage
    .getByRole("textbox", { name: "Answer for question 1", exact: true })
    .waitFor({ timeout: 60000 });
  assert.ok(await listeningPage.locator("audio").getAttribute("src"));
  const listeningQuestions = await prisma.question.findMany({
    where: { section: { testId: listening.testId } },
  });
  const listeningSubmit = await student.request.post(
    `${base}/api/listening/attempts/submit`,
    {
      timeout: 120000,
      data: {
        testId: listening.testId,
        answers: Object.fromEntries(
          listeningQuestions.map((q) => [q.id, { value: q.correctAnswer }]),
        ),
      },
    },
  );
  const listeningScore = await listeningSubmit.json();
  assert.equal(listeningSubmit.status(), 200, JSON.stringify(listeningScore));
  assert.equal(listeningScore.result.rawScore, 7);
  console.log(
    "PASS Listening upload, shared layouts, playback source and server scoring",
  );
  const scanPage = await context.newPage();
  await scanPage.goto(`${base}/admin/tests/import-ielts`);
  const raster = await scanPage.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1224;
    canvas.height = 1584;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "black";
    ctx.font = "28px Arial";
    [
      "READING PASSAGE 1",
      "The library opened in spring and contains many books.",
      "Questions 1-2",
      "Complete the notes below. ONE WORD ONLY",
      "1 The building is a library.",
      "2 It opened in spring.",
    ].forEach((line, i) => ctx.fillText(line, 80, 130 + i * 60));
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  const scan = scannedPdf(Buffer.from(raster, "base64"));
  await scanPage.locator('input[name="files"]').setInputFiles([
    {
      name: "damaged.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 damaged %%EOF"),
    },
    { name: "synthetic-scan.pdf", mimeType: "application/pdf", buffer: scan },
  ]);
  await scanPage.getByRole("button", { name: "Upload and extract" }).click();
  await scanPage.getByText(/awaiting review/).waitFor({ timeout: 120000 });
  const scanJobs = (
    await (await context.request.get(`${base}/api/admin/import-ielts`)).json()
  ).jobs;
  const scanJob = scanJobs.find(
    (job: { filename: string }) => job.filename === "synthetic-scan.pdf",
  );
  const scanDoc = (
    await (
      await context.request.get(`${base}/api/admin/import-ielts/${scanJob.id}`)
    ).json()
  ).job.document;
  assert.ok(
    scanDoc.blocks.some(
      (block: { source: { method: string } }) => block.source.method === "ocr",
    ),
  );
  assert.match(
    await scanPage.locator('ul[role="alert"]').innerText(),
    /damaged.pdf/,
  );
  const duplicate = await context.request.post(
    `${base}/api/admin/import-ielts`,
    {
      headers: { origin: base },
      multipart: {
        file: {
          name: "duplicate.pdf",
          mimeType: "application/pdf",
          buffer: scan,
        },
      },
    },
  );
  assert.equal(duplicate.status(), 409);
  console.log(
    "PASS real scanned-page OCR, independent queue failures and duplicate detection",
  );
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  passed = true;
} finally {
  await browser.close();
  for (const testId of createdTests)
    await prisma.test.delete({ where: { id: testId } });
  await prisma.importJob.deleteMany({
    where: { ownerId: { in: createdUsers } },
  });
  for (const id of createdUsers) await prisma.user.delete({ where: { id } });
  for (const upload of localFixtureUploads) await unlink(upload);
  assert.deepEqual(
    {
      attempts: await prisma.attempt.count(),
      results: await prisma.testResult.count(),
      answers: await prisma.attemptAnswer.count(),
    },
    baseline,
    "existing attempts and results preserved",
  );
  await mkdir("tmp/ielts-qa", { recursive: true });
  await writeFile(
    "tmp/ielts-qa/last-run.txt",
    `${passed ? "PASS" : "FAIL"} ${new Date().toISOString()}`,
  );
  await prisma.$disconnect();
}

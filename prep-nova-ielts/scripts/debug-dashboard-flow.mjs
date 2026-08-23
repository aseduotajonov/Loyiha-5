import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const outputDirectory = path.resolve(process.cwd(), "dashboard-debug");
const browser = await chromium.launch({
  executablePath:
    process.env.QA_BROWSER ||
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const evidence = {
  console: [],
  pageErrors: [],
  failedRequests: [],
  responses: [],
  stages: [],
};

page.on("console", (message) => {
  if (["error", "warning"].includes(message.type())) {
    evidence.console.push({ type: message.type(), text: message.text() });
  }
});
page.on("pageerror", (error) => evidence.pageErrors.push(error.message));
page.on("requestfailed", (request) => {
  evidence.failedRequests.push({
    method: request.method(),
    url: request.url(),
    error: request.failure()?.errorText || "unknown",
  });
});
page.on("response", async (response) => {
  if (response.status() >= 300 || response.url().includes("/api/auth/")) {
    evidence.responses.push({
      method: response.request().method(),
      status: response.status(),
      url: response.url(),
      location: response.headers()["location"] || null,
    });
  }
});

async function snapshot(stage) {
  const session = await page
    .evaluate(async () => {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      return { status: response.status, body: await response.json() };
    })
    .catch((error) => ({ error: String(error) }));
  evidence.stages.push({
    stage,
    url: page.url(),
    title: await page.title(),
    h1: await page
      .locator("h1")
      .first()
      .textContent()
      .catch(() => null),
    session,
  });
  await page.screenshot({
    path: path.join(outputDirectory, `${stage}.png`),
    fullPage: false,
  });
}

await mkdir(outputDirectory, { recursive: true });

try {
  await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 60_000 });
  await snapshot("01-home-anonymous");

  await page.goto(`${baseUrl}/login`, {
    waitUntil: "networkidle",
    timeout: 60_000,
  });
  await snapshot("02-login");

  await page.getByLabel("Email").fill("student@prepnova.test");
  await page.locator('input[name="password"]').fill("StudentPass123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const reachedDashboard = await page
    .waitForURL(`${baseUrl}/dashboard`, { timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  evidence.loginNavigation = { reachedDashboard };
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await snapshot("03-after-login");

  const directResponse = await page.goto(`${baseUrl}/dashboard`, {
    waitUntil: "networkidle",
    timeout: 60_000,
  });
  evidence.directDashboard = {
    finalStatus: directResponse?.status() ?? null,
    finalUrl: page.url(),
  };
  await snapshot("04-direct-dashboard");

  await page.reload({ waitUntil: "networkidle", timeout: 60_000 });
  await snapshot("05-dashboard-refresh");
} finally {
  await writeFile(
    path.join(outputDirectory, "flow-evidence.json"),
    `${JSON.stringify(evidence, null, 2)}\n`,
  );
  await context.close();
  await browser.close();
}

console.log(JSON.stringify(evidence, null, 2));

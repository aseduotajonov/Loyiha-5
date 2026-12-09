import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.QA_BASE_URL || "http://127.0.0.1:3000";
const output = "dashboard-debug/analytics";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.QA_BROWSER ||
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const page = await browser.newPage();
const errors = [];
const report = { viewports: [], links: [], errors };
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
try {
  const csrf = await (await page.request.get(`${base}/api/auth/csrf`)).json();
  const login = await page.request.post(
    `${base}/api/auth/callback/credentials`,
    {
      form: {
        csrfToken: csrf.csrfToken,
        email: "student@prepnova.test",
        password: "StudentPass123!",
        callbackUrl: `${base}/dashboard`,
        json: "true",
      },
    },
  );
  assert.ok(login.ok(), "Demo account login must succeed");
  await page.goto(`${base}/dashboard`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.getByRole("heading", { name: "Performance overview" }).waitFor();
  await page.waitForFunction(
    () =>
      !document
        .querySelector('a[href="/profile?section=study"]')
        ?.textContent?.includes("Loading"),
    undefined,
    { timeout: 60000 },
  );
  await page.evaluate(() =>
    Promise.all(
      Array.from(document.images).map((img) => img.decode().catch(() => {})),
    ),
  );
  const chart = page.getByRole("region", { name: "Learning progress" });
  await chart.getByRole("button", { name: "Writing", exact: true }).click();
  assert.equal(
    await chart
      .getByRole("button", { name: "Writing", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const point = chart.locator('circle[role="button"]').first();
  if (await point.count()) {
    await point.hover();
    assert.ok(await chart.locator('g[pointer-events="none"]').count());
    await point.focus();
    await page.keyboard.press("Escape");
    assert.equal(await chart.locator('g[pointer-events="none"]').count(), 0);
  }
  await chart.getByRole("button", { name: "Listening", exact: true }).click();
  assert.equal(
    await chart
      .getByRole("button", { name: "Listening", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await chart.getByRole("button", { name: "All skills" }).click();
  for (const width of [1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    assert.equal(overflow, false, `Overflow at ${width}px`);
    if (width < 1024) {
      await page
        .getByRole("button", { name: "Open learner navigation" })
        .click();
      await page.getByRole("dialog", { name: "Learner navigation" }).waitFor();
      await page.keyboard.press("Escape");
    }
    await page.screenshot({
      path: `${output}/dashboard-${width}.png`,
      fullPage: true,
    });
    report.viewports.push({ width, overflow });
  }
  for (const name of ["View full plan", "View feedback"]) {
    const link = page.getByRole("link", { name, exact: true }).first();
    if (await link.count()) {
      const href = await link.getAttribute("href");
      const result = await page.request.get(`${base}${href}`, {
        maxRetries: 2,
      });
      assert.equal(result.status(), 200);
      assert.ok(!result.url().includes("/login"));
      report.links.push({ name, href, status: result.status() });
    }
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  // Playwright request errors can include authentication cookies in their call log.
  console.error(
    error instanceof Error
      ? error.message.split("\n")[0]
      : "Dashboard QA failed",
  );
  process.exitCode = 1;
} finally {
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}

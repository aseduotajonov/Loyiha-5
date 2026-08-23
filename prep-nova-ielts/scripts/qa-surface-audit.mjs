import { chromium } from "playwright-core";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const executablePath =
  process.env.QA_BROWSER_PATH || "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const routes = (process.env.QA_ROUTES || "/dashboard,/tests").split(",").filter(Boolean);

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded" });
const csrfToken = await page.evaluate(async () =>
  fetch("/api/auth/csrf")
    .then((response) => response.json())
    .then((payload) => payload.csrfToken),
);
await page.evaluate(
  async ({ csrf, base }) => {
    await fetch("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        csrfToken: csrf,
        email: "student@prepnova.test",
        password: "StudentPass123!",
        callbackUrl: `${base}/dashboard`,
        json: "true",
      }),
    });
  },
  { csrf: csrfToken, base: baseUrl },
);

const results = [];
for (const route of routes) {
  await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor({ state: "visible" });
  await page.waitForTimeout(350);
  results.push(
    await page.evaluate((currentRoute) => {
      const selectors = [
        ".glass-sidebar",
        ".glass-panel",
        ".glass-card",
        ".inset-surface",
        ".glass-control",
        ".floating-control",
      ];
      return {
        route: currentRoute,
        bodyBackground: getComputedStyle(document.body).background,
        atmosphereBackground: getComputedStyle(document.querySelector(".learner-atmosphere"))
          .background,
        surfaces: Object.fromEntries(
          selectors.map((selector) => {
            const element = document.querySelector(selector);
            if (!element) return [selector, null];
            const style = getComputedStyle(element);
            return [
              selector,
              {
                background: style.background,
                borderColor: style.borderColor,
                boxShadow: style.boxShadow,
                backdropFilter: style.backdropFilter || style.webkitBackdropFilter,
              },
            ];
          }),
        ),
      };
    }, route),
  );
}

process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
await browser.close();

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const outputDirectory = path.resolve(process.cwd(), "dashboard-debug/final");
const executablePath =
  process.env.QA_BROWSER ||
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const viewports = [
  { width: 1440, height: 1000 },
  { width: 1280, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({
  viewport: viewports[0],
  serviceWorkers: "block",
});
const page = await context.newPage();
const report = { viewports: [], interactions: [], browserErrors: [] };

page.on("console", (message) => {
  if (message.type() === "error") {
    report.browserErrors.push({
      type: "console",
      url: page.url(),
      text: message.text(),
    });
  }
});
page.on("pageerror", (error) => {
  report.browserErrors.push({
    type: "pageerror",
    url: page.url(),
    text: error.message,
  });
});
page.on("response", (response) => {
  if (response.status() >= 400) {
    report.browserErrors.push({
      type: "http",
      url: response.url(),
      status: response.status(),
    });
  }
});

async function login() {
  await page.goto(`${baseUrl}/login`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  const email = page.locator('input[name="email"]');
  await email.waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForFunction(
    () => !document.querySelector('input[name="email"]')?.disabled,
    undefined,
    { timeout: 30_000 },
  );
  await email.fill("student@prepnova.test");
  await page.locator('input[name="password"]').fill("StudentPass123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${baseUrl}/dashboard`, { timeout: 45_000 });
  await page.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
}

async function settleDashboard() {
  if (new URL(page.url()).pathname !== "/dashboard") {
    await page.goto(`${baseUrl}/dashboard`, {
      waitUntil: "commit",
      timeout: 90_000,
    });
  }
  await page.getByRole("heading", { level: 1 }).waitFor({
    state: "visible",
    timeout: 60_000,
  });
  await page.waitForFunction(
    () =>
      !document
        .querySelector('a[href="/profile?section=study"]')
        ?.textContent?.includes("Loading"),
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(300);
}

async function recordLink(name, locator, expected) {
  await settleDashboard();
  const link = locator();
  const href = await link.getAttribute("href");
  const target = new URL(href, baseUrl);
  const dashboardUrl = page.url();
  await Promise.all([
    page.waitForURL((url) => url.href !== dashboardUrl, { timeout: 90_000 }),
    link.click(),
  ]);
  await page.waitForTimeout(250);
  const clickedUrl = new URL(page.url());
  const response = await context.request.get(clickedUrl.href, {
    maxRedirects: 10,
    timeout: 90_000,
  });
  const finalUrl = new URL(response.url());
  report.interactions.push({
    name,
    href,
    clickedPath: `${clickedUrl.pathname}${clickedUrl.search}`,
    finalPath: `${finalUrl.pathname}${finalUrl.search}`,
    status: response.status(),
    passed:
      response.status() < 400 &&
      !finalUrl.pathname.startsWith("/login") &&
      expected(finalUrl),
  });
}

try {
  await login();
  await page.reload({ waitUntil: "commit", timeout: 90_000 });
  await settleDashboard();

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => ({
      path: location.pathname,
      h1: document.querySelector("h1")?.textContent?.trim() || null,
      horizontalOverflow:
        Math.max(
          document.documentElement.scrollWidth,
          document.body.scrollWidth,
        ) >
        document.documentElement.clientWidth + 1,
      shellVisible: Boolean(
        document.querySelector('[aria-label="PrepNova dashboard"]'),
      ),
    }));

    if (viewport.width < 1024) {
      const trigger = page.getByRole("button", {
        name: "Open learner navigation",
      });
      await trigger.click();
      const drawer = page.getByRole("dialog", { name: "Learner navigation" });
      await drawer.waitFor({ state: "visible" });
      const focusInside = await drawer.evaluate((element) =>
        element.contains(document.activeElement),
      );
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
      await page
        .waitForFunction(
          () =>
            document.activeElement?.getAttribute("aria-label") ===
            "Open learner navigation",
          undefined,
          { timeout: 2_000 },
        )
        .catch(() => undefined);
      const focusReturned = await trigger.evaluate(
        (element) => element === document.activeElement,
      );
      metrics.mobileDrawer = { focusInside, focusReturned };

      await page.getByRole("button", { name: "Notifications" }).click();
      const notifications = page.getByRole("dialog", {
        name: "Notifications",
      });
      await notifications.waitFor({ state: "visible" });
      await page.waitForFunction(
        () =>
          !document
            .querySelector('[role="dialog"][aria-label="Notifications"]')
            ?.textContent?.includes("Loading notifications"),
        undefined,
        { timeout: 30_000 },
      );
      metrics.notifications = {
        opened: true,
        centerLink:
          (await notifications
            .getByRole("link", { name: "Open notification center" })
            .count()) === 1,
        error:
          (await notifications.getByRole("alert").count()) > 0
            ? await notifications.getByRole("alert").textContent()
            : null,
      };
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Open account menu" }).click();
      const accountMenu = page.getByRole("menu");
      await accountMenu.waitFor({ state: "visible" });
      metrics.accountMenu = {
        opened: true,
        profile:
          (await accountMenu
            .getByRole("menuitem", { name: "Profile & settings" })
            .count()) === 1,
        billing:
          (await accountMenu
            .getByRole("menuitem", { name: "Subscription & billing" })
            .count()) === 1,
        notifications:
          (await accountMenu
            .getByRole("menuitem", { name: "Notifications" })
            .count()) === 1,
      };
      await page.keyboard.press("Escape");
      await accountMenu.waitFor({ state: "hidden" });
    }

    await page.waitForTimeout(750);

    const screenshot = `dashboard-${viewport.width}x${viewport.height}.png`;
    await page.screenshot({
      path: path.join(outputDirectory, screenshot),
      fullPage: false,
    });
    report.viewports.push({ viewport, ...metrics, screenshot });
  }

  await page.setViewportSize(viewports[0]);
  await recordLink(
    "Recommended action",
    () => page.getByRole("link", { name: /Start planned activity/i }),
    (url) =>
      [
        "/vocabulary",
        "/mistakes",
        "/writing",
        "/speaking/practice",
        "/study-plan",
        "/tests/diagnostic",
        "/tests/listening",
        "/tests/reading",
        "/pricing",
      ].some(
        (pathname) =>
          url.pathname === pathname || url.pathname.startsWith(`${pathname}/`),
      ) || url.pathname.startsWith("/full-mock/"),
  );
  for (const [name, pathname] of [
    ["Listening skill", "/tests/listening"],
    ["Reading skill", "/tests/reading"],
    ["Writing skill", "/writing"],
    ["Speaking skill", "/speaking"],
  ]) {
    await recordLink(
      name,
      () =>
        page
          .locator('section[aria-label="Band progress and overall band"]')
          .getByRole("link", { name: new RegExp(name.split(" ")[0], "i") }),
      (url) => url.pathname === pathname,
    );
  }
  await recordLink(
    "View plan",
    () => page.getByRole("link", { name: "View plan" }),
    (url) => url.pathname === "/study-plan",
  );
  await recordLink(
    "View all results",
    () => page.getByRole("link", { name: "View all" }),
    (url) => ["/progress", "/pricing"].includes(url.pathname),
  );
  await recordLink(
    "Latest result review",
    () =>
      page
        .locator('section[aria-labelledby="recent-attempts-title"]')
        .getByRole("link", { name: "Review", exact: true })
        .first(),
    (url) =>
      url.pathname.endsWith("/result") &&
      Boolean(url.searchParams.get("attemptId")),
  );
  await recordLink(
    "Exam date settings",
    () => page.getByRole("link", { name: /Exam Date/i }),
    (url) =>
      url.pathname === "/profile" &&
      url.searchParams.get("section") === "study",
  );
  await recordLink(
    "Study streak",
    () => page.getByRole("link", { name: /Day Streak/i }),
    (url) => url.pathname === "/study-plan",
  );

  for (const [name, pathname] of [
    ["All Tests", "/tests"],
    ["Full Mock", "/full-mock"],
    ["Ask AI", "/ask-ai"],
  ]) {
    await recordLink(
      `${name} sidebar navigation`,
      () =>
        page
          .locator('aside[aria-label="Learner navigation"]')
          .getByRole("link", { name, exact: true }),
      (url) => url.pathname === pathname,
    );
  }

  await recordLink(
    "Desktop account and billing",
    () =>
      page.locator(
        'aside[aria-label="Learner navigation"] > a[href="/billing"]',
      ),
    (url) => url.pathname === "/billing",
  );

  await settleDashboard();
  for (const groupName of ["Learning", "Community", "Support & Settings"]) {
    const group = page.getByRole("button", { name: groupName, exact: true });
    await group.click();
    const expanded = (await group.getAttribute("aria-expanded")) === "true";
    report.interactions.push({
      name: `${groupName} navigation group`,
      expanded,
      passed: expanded,
    });
    await group.click();
  }

  await page
    .getByRole("button", { name: "Support & Settings", exact: true })
    .click();
  await recordLink(
    "Profile settings navigation",
    () => page.getByRole("link", { name: "Settings", exact: true }),
    (url) => url.pathname === "/profile",
  );

  await settleDashboard();
  await page.getByRole("button", { name: "Collapse learner sidebar" }).click();
  await page.waitForFunction(
    () => localStorage.getItem("prepnova:sidebar-collapsed") === "true",
  );
  const collapsed = await page
    .getByRole("button", { name: "Expand learner sidebar" })
    .isVisible();
  await page.reload({ waitUntil: "commit", timeout: 90_000 });
  await page.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
  await page
    .getByRole("button", { name: "Expand learner sidebar" })
    .waitFor({ state: "visible", timeout: 30_000 });
  const persisted = await page
    .getByRole("button", { name: "Expand learner sidebar" })
    .isVisible();
  await page.getByRole("button", { name: "Expand learner sidebar" }).click();
  report.interactions.push({
    name: "Sidebar collapse persistence",
    collapsed,
    persisted,
    passed: collapsed && persisted,
  });
} finally {
  await context.close();
  await browser.close();
}

report.passed =
  report.viewports.every(
    (item) =>
      item.path === "/dashboard" &&
      !item.horizontalOverflow &&
      item.shellVisible &&
      (!item.mobileDrawer ||
        (item.mobileDrawer.focusInside && item.mobileDrawer.focusReturned)) &&
      (!item.notifications ||
        (item.notifications.opened &&
          item.notifications.centerLink &&
          !item.notifications.error)) &&
      (!item.accountMenu ||
        (item.accountMenu.opened &&
          item.accountMenu.profile &&
          item.accountMenu.billing &&
          item.accountMenu.notifications)),
  ) &&
  report.interactions.every((item) => item.passed) &&
  report.browserErrors.length === 0;

await writeFile(
  path.join(outputDirectory, "dashboard-browser-report.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;

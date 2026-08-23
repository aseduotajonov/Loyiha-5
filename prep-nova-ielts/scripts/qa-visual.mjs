import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const executablePath =
  process.env.QA_BROWSER_PATH || "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const outputDirectory = path.join(
  process.cwd(),
  process.env.QA_OUTPUT_DIR || "visual-qa-2026-08-08-background-rebuild",
);
const requestedPriority = splitEnv("QA_PRIORITY");
const requestedResponsive = splitEnv("QA_RESPONSIVE");
const requestedSizes = splitEnv("QA_RESPONSIVE_SIZES");

const referenceRoutes = [
  ["dashboard", "/dashboard"],
  ["all-tests", "/tests"],
  ["diagnostic", "/tests/diagnostic"],
  ["listening", "/tests/listening"],
  ["reading", "/tests/reading"],
  ["writing", "/writing"],
  ["active-writing", "/writing/task-2"],
  ["full-mock", "/full-mock"],
  ["speaking", "/speaking"],
  ["active-speaking", "/speaking/practice"],
  ["results", "/progress"],
  ["study-plan", "/study-plan"],
  ["vocabulary", "/vocabulary"],
  ["mistakes", "/mistakes"],
  ["reports", "/reports"],
  ["resources", "/resources"],
  ["articles", "/articles"],
  ["ask-ai", "/ask-ai"],
  ["messages", "/messages"],
  ["community", "/community"],
  ["help", "/help"],
  ["profile", "/profile"],
  ["billing", "/billing"],
  ["notifications", "/notifications"],
  ["writing-submissions", "/writing/submissions"],
  ["writing-submission-detail", "/writing/submissions/cmsj83p770001lgtz3iepw8m6"],
  ["speaking-result", "/speaking/result/cmsj83p7d0002lgtz2v48cc3h"],
  [
    "listening-result",
    "/tests/listening/cmrhtc9n60004rwtz0o6rxflb/result?attemptId=cmsj9pbw601uclgtzdvv8hgx4",
  ],
  [
    "listening-review",
    "/tests/listening/cmrhtc9n60004rwtz0o6rxflb/review/cmsj9pbw601uclgtzdvv8hgx4",
  ],
  [
    "full-mock-result",
    "/full-mock/cmrhtc9zd0044rwtzjgbsk63h/result?attemptId=cmsj83kvk0000lgtzp14tko7n",
  ],
  [
    "diagnostic-result",
    "/tests/diagnostic/cmrhtca0g004prwtzif4gapl7/result?attemptId=cmritm9dr0000u0tzjrm9t12z",
  ],
];

const priorityRoutes = [
  ["dashboard", "/dashboard"],
  ["all-tests", "/tests"],
];

const responsiveViewports = [
  { width: 1586, height: 992 },
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

const priorityViewports = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
];

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < 45_000) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error("The local application server did not become ready.");
}

async function login(page) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded" });
  const csrf = await page.evaluate(async () => {
    const response = await fetch("/api/auth/csrf");
    return response.json();
  });
  const authenticated = await page.evaluate(
    async ({ csrfToken, base }) => {
      const response = await fetch("/api/auth/callback/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          csrfToken,
          email: "student@prepnova.test",
          password: "StudentPass123!",
          callbackUrl: `${base}/dashboard`,
          json: "true",
        }),
      });
      if (!response.ok) return false;
      const session = await fetch("/api/auth/session").then((item) => item.json());
      return Boolean(session.user?.id);
    },
    { csrfToken: csrf.csrfToken, base: baseUrl },
  );
  if (!authenticated) throw new Error("The local demo learner could not be authenticated.");
  await page.evaluate(async () => {
    await fetch("/api/learner-context", { cache: "no-store" });
  });
}

async function navigate(page, route) {
  let response = null;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await page.goto(`${baseUrl}${route}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      await page.waitForTimeout(800 * (attempt + 1));
    }
  }
  if (lastError) throw lastError;
  if (response && response.status() >= 400) {
    throw new Error(`${route} returned ${response.status()}.`);
  }
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await page
    .waitForFunction(() => !document.body.textContent?.includes("Loading..."), null, {
      timeout: 20_000,
    })
    .catch(() => undefined);
  await page.waitForTimeout(350);
  return response?.status() ?? 200;
}

async function inspect(page, name, route, viewport, screenshotName) {
  await page.setViewportSize(viewport);
  const status = await navigate(page, route);
  const metrics = await page.evaluate(() => {
    const sidebar = document.querySelector('aside[aria-label="Learner navigation"], aside');
    const heading = document.querySelector("h1");
    const bottomNav = document.querySelector('nav[aria-label="Priority learner navigation"]');
    const main = document.querySelector("main");
    const controls = [...document.querySelectorAll("button, a, input, select, textarea")];
    const atmosphere = document.querySelector(".pn-atmosphere");
    const decorativeSelectors = [
      ".learner-type-motif",
      ".learner-linguistic-mark",
      ".learner-grid-cluster",
      ".learner-academic-geometry",
      ".learner-connection-trace",
      ".learner-lower-geometry",
      ".learner-tile-cluster",
      ".learner-near-accents",
    ];
    const decorations = decorativeSelectors.flatMap((selector) =>
      [...document.querySelectorAll(selector)].map((element) => ({ selector, element })),
    );
    const visibleDecorations = decorations.filter(({ element }) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        rect.width > 0 &&
        rect.height > 0
      );
    });
    const firstPanel = document.querySelector(".glass-panel, .glass-card, .surface-card");
    const panelStyle = firstPanel ? getComputedStyle(firstPanel) : null;
    return {
      url: location.pathname + location.search,
      title: heading?.textContent?.trim() ?? null,
      viewport: { width: innerWidth, height: innerHeight },
      document: {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        scrollHeight: document.documentElement.scrollHeight,
      },
      horizontalOverflow:
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      sidebar: sidebar
        ? {
            width: Math.round(sidebar.getBoundingClientRect().width),
            left: Math.round(sidebar.getBoundingClientRect().left),
            right: Math.round(sidebar.getBoundingClientRect().right),
            visible: getComputedStyle(sidebar).display !== "none",
          }
        : null,
      heading: heading
        ? {
            x: Math.round(heading.getBoundingClientRect().x),
            y: Math.round(heading.getBoundingClientRect().y),
            width: Math.round(heading.getBoundingClientRect().width),
            fontSize: getComputedStyle(heading).fontSize,
            lineHeight: getComputedStyle(heading).lineHeight,
          }
        : null,
      main: main
        ? {
            x: Math.round(main.getBoundingClientRect().x),
            width: Math.round(main.getBoundingClientRect().width),
          }
        : null,
      bottomNavigationVisible: Boolean(bottomNav && getComputedStyle(bottomNav).display !== "none"),
      background: atmosphere
        ? {
            composition: atmosphere.getAttribute("data-composition"),
            designSeed: atmosphere.getAttribute("data-design-seed"),
            position: getComputedStyle(atmosphere).position,
            height: Math.round(atmosphere.getBoundingClientRect().height),
            decorationCount: decorations.length,
            visibleDecorationCount: visibleDecorations.length,
            visibleDecorationTypes: [...new Set(visibleDecorations.map((item) => item.selector))],
            fixedDecorationCount: decorations.filter(
              ({ element }) => getComputedStyle(element).position === "fixed",
            ).length,
            pointerEvents: getComputedStyle(atmosphere).pointerEvents,
            userSelect: getComputedStyle(atmosphere).userSelect,
            panelSample: panelStyle
              ? {
                  background: panelStyle.background,
                  backdropFilter: panelStyle.backdropFilter || panelStyle.webkitBackdropFilter,
                }
              : null,
          }
        : null,
      undersizedTouchTargets: controls
        .filter((item) => {
          const rect = item.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (rect.width < 40 || rect.height < 40);
        })
        .slice(0, 30)
        .map((item) => ({
          text: (item.getAttribute("aria-label") || item.textContent || item.tagName)
            .trim()
            .slice(0, 80),
          width: Math.round(item.getBoundingClientRect().width),
          height: Math.round(item.getBoundingClientRect().height),
        })),
    };
  });
  await page.screenshot({
    path: path.join(outputDirectory, screenshotName),
    fullPage: false,
    animations: "disabled",
  });
  return { name, route, status, screenshot: screenshotName, ...metrics };
}

async function verifyMobileDrawer(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await navigate(page, "/dashboard");
  const trigger = page.getByRole("button", { name: "Open learner navigation" });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Learner navigation" });
  await drawer.waitFor({ state: "visible" });
  const initialFocusInside = await drawer.evaluate((element) =>
    element.contains(document.activeElement),
  );
  await page.screenshot({
    path: path.join(outputDirectory, "mobile-navigation-drawer-390x844.png"),
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  const focusReturned = await trigger.evaluate((element) => element === document.activeElement);
  return {
    screenshot: "mobile-navigation-drawer-390x844.png",
    initialFocusInside,
    escapeClosed: true,
    focusReturned,
  };
}

async function captureExamWorkspace(page) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await navigate(page, "/tests/listening");
  const continueLink = page.getByRole("link", { name: /continue test/i }).first();
  const startLink = page.getByRole("link", { name: /start test/i }).first();
  const existingAttempt = Boolean(await continueLink.count());
  const targetLink = existingAttempt ? continueLink : startLink;
  if (!(await targetLink.count())) {
    return {
      skipped: true,
      reason: "No published Listening activity was available for a safe workspace preview.",
    };
  }
  const href = await targetLink.getAttribute("href");
  if (!href) return { skipped: true, reason: "The continue action had no route." };
  if (!existingAttempt) {
    await page.route("**/api/listening/attempts", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ attemptId: "visual-qa-preview-only" }),
        });
        return;
      }
      await route.continue();
    });
  }
  await navigate(page, href);
  const separation = await page.evaluate(() => ({
    learnerSidebar: Boolean(document.querySelector('nav[aria-label="Learner navigation"]')),
    learnerBottomNavigation: Boolean(
      document.querySelector('nav[aria-label="Priority learner navigation"]'),
    ),
    marketingNavigation: Boolean(document.querySelector('nav[aria-label="Primary navigation"]')),
    upgradePromotion: document.body.textContent?.includes("Upgrade to Premium") ?? false,
  }));
  await page.screenshot({
    path: path.join(outputDirectory, "active-listening-workspace-1280x720.png"),
    animations: "disabled",
  });
  return {
    skipped: false,
    href,
    existingAttempt,
    persisted: existingAttempt,
    note: existingAttempt
      ? "Continued an existing saved attempt without submitting it."
      : "Opened published content with autosave intercepted in the local QA browser, so no attempt record was created.",
    screenshot: "active-listening-workspace-1280x720.png",
    separation,
  };
}

async function main() {
  await waitForServer();
  await mkdir(outputDirectory, { recursive: true });

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-features=CalculateNativeWinOcclusion",
    ],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    colorScheme: "light",
    reducedMotion: "reduce",
    locale: "en-US",
    serviceWorkers: "block",
  });
  const diagnostics = [];

  try {
    const loginPage = await context.newPage();
    attachDiagnostics(loginPage, diagnostics);
    await login(loginPage);
    await loginPage.close();

    const priority = [];
    const selectedPriorityRoutes = filterRoutes(priorityRoutes, requestedPriority);
    for (const viewport of priorityViewports) {
      priority.push(
        ...(await mapLimit(selectedPriorityRoutes, 1, async ([name, route]) => {
          const result = await captureRoute(
            context,
            diagnostics,
            name,
            route,
            viewport,
            `${name}-${viewport.width}x${viewport.height}.png`,
          );
          process.stdout.write(`CAPTURED ${name} ${viewport.width}x${viewport.height}\n`);
          return result;
        })),
      );
    }

    const responsive = [];
    const viewportList = requestedSizes.length
      ? responsiveViewports.filter((viewport) =>
          requestedSizes.includes(`${viewport.width}x${viewport.height}`),
        )
      : responsiveViewports;
    const routeList = filterRoutes(referenceRoutes, requestedResponsive);
    for (const viewport of viewportList) {
      responsive.push(
        ...(await mapLimit(routeList, 1, async ([name, route]) =>
          captureRoute(
            context,
            diagnostics,
            name,
            route,
            viewport,
            `${name}-${viewport.width}x${viewport.height}.png`,
          ),
        )),
      );
    }

    let drawer = null;
    let examWorkspace = null;
    if (process.env.QA_SKIP_INTERACTIONS !== "true") {
      const interactionPage = await context.newPage();
      attachDiagnostics(interactionPage, diagnostics);
      drawer = await verifyMobileDrawer(interactionPage);
      examWorkspace = await captureExamWorkspace(interactionPage);
      await interactionPage.close();
    }
    const report = {
      generatedAt: new Date().toISOString(),
      baseUrl,
      browserVersion: browser.version(),
      priority,
      responsive,
      drawer,
      examWorkspace,
      diagnostics,
    };
    await writeFile(
      path.join(outputDirectory, "visual-qa-report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    process.stdout.write(`PRIORITY ${priority.length}\n`);
    process.stdout.write(`RESPONSIVE ${responsive.length}\n`);
    process.stdout.write(`DIAGNOSTICS ${diagnostics.length}\n`);
    process.stdout.write(`REPORT ${path.join(outputDirectory, "visual-qa-report.json")}\n`);
  } finally {
    await context.close();
    await browser.close();
  }
}

async function captureRoute(context, diagnostics, name, route, viewport, screenshotName) {
  const page = await context.newPage();
  attachDiagnostics(page, diagnostics);
  try {
    return await inspect(page, name, route, viewport, screenshotName);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    diagnostics.push({ type: "capture", route, text: message });
    return {
      name,
      route,
      status: null,
      screenshot: null,
      error: message,
      viewport,
    };
  } finally {
    await page.close().catch(() => undefined);
  }
}

function attachDiagnostics(page, diagnostics) {
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) {
      diagnostics.push({
        type: `console.${message.type()}`,
        route: page.url(),
        text: message.text(),
      });
    }
  });
  page.on("pageerror", (error) => {
    diagnostics.push({ type: "pageerror", route: page.url(), text: error.message });
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      diagnostics.push({
        type: "http",
        route: page.url(),
        status: response.status(),
        url: response.url(),
      });
    }
  });
}

function splitEnv(name) {
  return (process.env[name] || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function filterRoutes(routes, names) {
  return names.length ? routes.filter(([name]) => names.includes(name)) : routes;
}

async function mapLimit(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function run() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => run()));
  return results;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});

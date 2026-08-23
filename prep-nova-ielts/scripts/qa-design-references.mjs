import { access, copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const learnerEmail = process.env.QA_LEARNER_EMAIL || "student@prepnova.test";
const learnerPassword = process.env.QA_LEARNER_PASSWORD || "StudentPass123!";
const strict = process.env.QA_DESIGN_STRICT === "true";
const selectedTargetIds = splitEnv("QA_DESIGN_TARGETS");
const selectedProfileIds = splitEnv("QA_DESIGN_PROFILES");

const targets = [
  target("01", "dashboard", "Dashboard", "/dashboard", "01-dashboard.png"),
  target("02", "all-tests", "All Tests", "/tests", "02-all-tests.png"),
  target(
    "03",
    "listening-workspace",
    "Listening Test Workspace",
    null,
    "03-listening-workspace.png",
    "listening",
  ),
  target(
    "04",
    "reading-workspace",
    "Reading Test Workspace",
    null,
    "04-reading-workspace.png",
    "reading",
  ),
  target(
    "05",
    "writing-workspace",
    "Writing Workspace",
    "/writing/task-1",
    "05-writing-workspace.png",
  ),
  target(
    "06",
    "speaking-practice",
    "Speaking Practice",
    "/speaking/practice",
    "06-speaking-practice.png",
  ),
  target("07", "full-mock", "Full Mock", "/full-mock", "07-full-mock.png"),
  target("08", "results", "Results", "/progress", "08-results.png"),
  target(
    "09",
    "learn-improve",
    "Learn & Improve",
    "/study-plan",
    "09-learn-improve.png",
  ),
  target("10", "vocabulary", "Vocabulary", "/vocabulary", "10-vocabulary.png"),
  target("11", "resources", "Resources", "/resources", "11-resources.png"),
  target("12", "articles", "Articles", "/articles", "12-articles.png"),
  target("13", "messages", "Messages", "/messages", "13-messages.png"),
  target("14", "community", "Community", "/community", "14-community.png"),
  target("15", "ask-ai", "Ask AI", "/ask-ai", "15-ask-ai.png"),
  target("16", "help-center", "Help Center", "/help", "16-help-center.png"),
  target("17", "settings", "Settings", "/profile", "17-settings.png"),
  target(
    "18",
    "account-plan",
    "Account & Plan",
    "/billing",
    "18-account-plan.png",
  ),
];

const captureProfiles = [
  { id: "1440x900", width: 1440, height: 900, expandedGroups: false },
  { id: "1024x768", width: 1024, height: 768, expandedGroups: false },
  { id: "768x1024", width: 768, height: 1024, expandedGroups: false },
  { id: "390x844", width: 390, height: 844, expandedGroups: false },
  {
    id: "1440x640-expanded",
    width: 1440,
    height: 640,
    expandedGroups: true,
  },
];

async function main() {
  await waitForServer();
  const outputDirectory = await createFreshOutputDirectory();
  const executablePath = await resolveBrowserExecutable();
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
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "reduce",
    locale: "en-US",
    serviceWorkers: "block",
  });
  const blockedMutations = [];
  let report;

  try {
    const loginPage = await context.newPage();
    await login(loginPage);
    await loginPage.close();

    await installMutationGuard(context, blockedMutations);
    const routeResolution = await resolveTargetRoutes(context);
    const selectedTargets = filterById(targets, selectedTargetIds);
    const selectedProfiles = filterById(captureProfiles, selectedProfileIds);
    if (!selectedTargets.length)
      throw new Error("QA_DESIGN_TARGETS did not match a target ID or slug.");
    if (!selectedProfiles.length)
      throw new Error("QA_DESIGN_PROFILES did not match a capture profile.");

    const referenceFiles = await prepareReferences(
      outputDirectory,
      selectedTargets,
    );
    const records = [];
    for (const currentTarget of selectedTargets) {
      const resolvedRoute = currentTarget.resolver
        ? (routeResolution[currentTarget.resolver]?.route ?? null)
        : currentTarget.route;
      for (const profile of selectedProfiles) {
        if (!resolvedRoute) {
          records.push({
            targetId: currentTarget.id,
            slug: currentTarget.slug,
            title: currentTarget.title,
            reference: currentTarget.reference,
            profile,
            route: null,
            status: "skipped",
            reason:
              routeResolution[currentTarget.resolver]?.reason ??
              "The target route could not be resolved from real learner data.",
            screenshot: null,
            diagnostics: [],
          });
          continue;
        }

        const record = await captureTarget({
          context,
          currentTarget,
          profile,
          route: resolvedRoute,
          outputDirectory,
        });
        records.push(record);
        process.stdout.write(
          `${record.status === "captured" ? "CAPTURED" : "FAILED"} ${currentTarget.id} ${profile.id}\n`,
        );
      }
    }

    report = buildReport({
      browserVersion: browser.version(),
      executablePath,
      outputDirectory,
      routeResolution,
      referenceFiles,
      records,
      blockedMutations,
      selectedTargets,
      selectedProfiles,
    });
    await writeReports(outputDirectory, report);
  } finally {
    await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }

  process.stdout.write(
    `REPORT ${path.join(report.outputDirectory, "design-reference-report.json")}\n`,
  );
  process.stdout.write(
    `CAPTURES ${report.summary.captured}/${report.summary.expectedCaptureCount}\n`,
  );
  process.stdout.write(
    `BLOCKED_MUTATIONS ${report.summary.blockedMutationCount}\n`,
  );
  if (strict && report.summary.strictFailureCount) process.exitCode = 1;
}

function target(id, slug, title, route, reference, resolver = null) {
  return { id, slug, title, route, reference, resolver };
}

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < 45_000) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`PrepNova did not become ready at ${baseUrl}.`);
}

async function resolveBrowserExecutable() {
  const candidates = [
    process.env.QA_BROWSER_PATH,
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {}
  }
  throw new Error(
    "No supported Chromium executable was found. Set QA_BROWSER_PATH explicitly.",
  );
}

async function createFreshOutputDirectory() {
  const root = path.resolve(
    process.cwd(),
    process.env.QA_DESIGN_OUTPUT_ROOT || ".",
  );
  await mkdir(root, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (let index = 0; index < 100; index += 1) {
    const suffix = index ? `-${index}` : "";
    const directory = path.join(
      root,
      `visual-qa-design-references-${stamp}${suffix}`,
    );
    try {
      await mkdir(directory);
      await mkdir(path.join(directory, "screenshots"));
      return directory;
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
    }
  }
  throw new Error("A fresh visual QA output directory could not be allocated.");
}

async function login(page) {
  const response = await page.goto(`${baseUrl}/login`, {
    waitUntil: "domcontentloaded",
    timeout: 45_000,
  });
  if (response && response.status() >= 400) {
    throw new Error(`/login returned ${response.status()}.`);
  }
  const csrfToken = await page.evaluate(async () => {
    const csrfResponse = await fetch("/api/auth/csrf");
    if (!csrfResponse.ok) throw new Error("Unable to obtain a CSRF token.");
    return (await csrfResponse.json()).csrfToken;
  });
  const authenticated = await page.evaluate(
    async ({ csrfToken: csrf, email, password, callbackUrl }) => {
      const authResponse = await fetch("/api/auth/callback/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          csrfToken: csrf,
          email,
          password,
          callbackUrl,
          json: "true",
        }),
      });
      if (!authResponse.ok) return false;
      const session = await fetch("/api/auth/session").then((item) =>
        item.json(),
      );
      if (!session.user?.id) return false;
      await fetch("/api/learner-context", { cache: "no-store" }).catch(
        () => undefined,
      );
      return true;
    },
    {
      csrfToken,
      email: learnerEmail,
      password: learnerPassword,
      callbackUrl: `${baseUrl}/dashboard`,
    },
  );
  if (!authenticated) {
    throw new Error(
      "The learner account could not be authenticated. Set QA_LEARNER_EMAIL and QA_LEARNER_PASSWORD if the local demo credentials differ.",
    );
  }
}

async function installMutationGuard(context, blockedMutations) {
  const applicationOrigin = new URL(baseUrl).origin;
  await context.route("**/*", async (route) => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const requestUrl = new URL(request.url());
    if (
      requestUrl.origin === applicationOrigin &&
      !["GET", "HEAD", "OPTIONS"].includes(method)
    ) {
      blockedMutations.push({
        at: new Date().toISOString(),
        method,
        url: request.url(),
        documentUrl: request.frame()?.url() || null,
      });
      await route.abort("blockedbyclient");
      return;
    }
    await route.continue();
  });
}

async function resolveTargetRoutes(context) {
  return {
    listening: await resolveActiveWorkspaceRoute(
      context,
      "listening",
      process.env.QA_DESIGN_LISTENING_ROUTE,
    ),
    reading: await resolveActiveWorkspaceRoute(
      context,
      "reading",
      process.env.QA_DESIGN_READING_ROUTE,
    ),
  };
}

async function resolveActiveWorkspaceRoute(context, skill, explicitRoute) {
  const catalogRoute = `/tests/${skill}`;
  if (explicitRoute) {
    const expectedPrefix = `${catalogRoute}/`;
    if (!explicitRoute.startsWith(expectedPrefix)) {
      return {
        route: null,
        catalogRoute,
        candidates: [],
        diagnostics: [],
        reason: `${skill} override must start with ${expectedPrefix}.`,
      };
    }
    return {
      route: explicitRoute,
      catalogRoute,
      candidates: [
        { href: explicitRoute, text: "Explicit real-data QA route" },
      ],
      diagnostics: [],
      reason: null,
    };
  }
  const page = await context.newPage();
  const diagnostics = [];
  attachDiagnostics(page, diagnostics);
  try {
    await navigate(page, catalogRoute);
    const candidates = await page.locator("a[href]").evaluateAll(
      (links, expectedSkill) =>
        links
          .map((link) => {
            const url = new URL(link.href, location.href);
            return {
              href: `${url.pathname}${url.search}`,
              origin: url.origin,
              text: (
                link.getAttribute("aria-label") ||
                link.textContent ||
                ""
              ).trim(),
            };
          })
          .filter((item) => {
            const pattern = new RegExp(
              `^/tests/${expectedSkill}/[^/?#]+/?(?:\\?.*)?$`,
            );
            return item.origin === location.origin && pattern.test(item.href);
          }),
      skill,
    );
    const ranked = candidates.sort(
      (left, right) => routePriority(right) - routePriority(left),
    );
    if (!ranked.length) {
      return {
        route: null,
        catalogRoute,
        candidates: [],
        diagnostics,
        reason: `No direct published ${skill} runner link exists in the authenticated catalog.`,
      };
    }
    return {
      route: ranked[0].href,
      catalogRoute,
      candidates: ranked,
      diagnostics,
      reason: null,
    };
  } catch (error) {
    return {
      route: null,
      catalogRoute,
      candidates: [],
      diagnostics,
      reason: error instanceof Error ? error.message : String(error),
    };
  } finally {
    await page.close().catch(() => undefined);
  }
}

function routePriority(candidate) {
  if (/continue|resume/i.test(candidate.text)) return 3;
  if (/start|begin/i.test(candidate.text)) return 2;
  return 1;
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
      await page.waitForTimeout(500 * (attempt + 1));
    }
  }
  if (lastError) throw lastError;
  if (response && response.status() >= 400) {
    throw new Error(`${route} returned ${response.status()}.`);
  }
  await page.locator("body").waitFor({ state: "visible", timeout: 45_000 });
  await page
    .waitForLoadState("networkidle", { timeout: 8_000 })
    .catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await page
    .waitForFunction(
      () =>
        !document.body.textContent?.includes("Loading...") &&
        !document.querySelector('[aria-busy="true"]'),
      null,
      { timeout: 10_000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(300);
  return response?.status() ?? null;
}

async function captureTarget({
  context,
  currentTarget,
  profile,
  route,
  outputDirectory,
}) {
  const page = await context.newPage();
  const diagnostics = [];
  attachDiagnostics(page, diagnostics);
  const screenshotName = `${currentTarget.id}-${currentTarget.slug}__${profile.id}.png`;
  const screenshotRelative = path
    .join("screenshots", screenshotName)
    .replaceAll("\\", "/");
  try {
    await page.setViewportSize({
      width: profile.width,
      height: profile.height,
    });
    const responseStatus = await navigate(page, route);
    const expandedNavigation = profile.expandedGroups
      ? await expandAllLearnerGroups(page)
      : null;
    const finalUrl = new URL(page.url());
    const screenshotPath = path.join(
      outputDirectory,
      "screenshots",
      screenshotName,
    );
    await page.screenshot({
      path: screenshotPath,
      fullPage: false,
      animations: "disabled",
    });
    const layout = await inspectLayout(page);
    const focus = await inspectKeyboardFocus(page);
    const viewportMatches =
      layout.viewport.width === profile.width &&
      layout.viewport.height === profile.height;
    return {
      targetId: currentTarget.id,
      slug: currentTarget.slug,
      title: currentTarget.title,
      reference: currentTarget.reference,
      profile,
      route,
      finalRoute: `${finalUrl.pathname}${finalUrl.search}`,
      responseStatus,
      status: "captured",
      screenshot: screenshotRelative,
      viewportMatches,
      expandedNavigation,
      layout,
      focus,
      diagnostics,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    diagnostics.push({ type: "capture", url: page.url(), text: message });
    let errorScreenshot = null;
    try {
      const name = `${currentTarget.id}-${currentTarget.slug}__${profile.id}__error.png`;
      await page.screenshot({
        path: path.join(outputDirectory, "screenshots", name),
        fullPage: false,
        animations: "disabled",
      });
      errorScreenshot = path.join("screenshots", name).replaceAll("\\", "/");
    } catch {}
    return {
      targetId: currentTarget.id,
      slug: currentTarget.slug,
      title: currentTarget.title,
      reference: currentTarget.reference,
      profile,
      route,
      finalRoute: safePageRoute(page.url()),
      responseStatus: null,
      status: "failed",
      reason: message,
      screenshot: errorScreenshot,
      diagnostics,
    };
  } finally {
    await page.close().catch(() => undefined);
  }
}

async function expandAllLearnerGroups(page) {
  const sidebar = page.locator('aside[aria-label="Learner navigation"]');
  if (!(await sidebar.count()) || !(await sidebar.first().isVisible())) {
    return { available: false, expanded: 0, total: 0, labels: [] };
  }
  const toggles = sidebar
    .first()
    .locator('button[aria-expanded][aria-controls^="learner-nav-"]');
  const total = await toggles.count();
  for (let index = 0; index < total; index += 1) {
    const toggle = toggles.nth(index);
    if ((await toggle.getAttribute("aria-expanded")) !== "true")
      await toggle.click();
  }
  await page.waitForTimeout(150);
  const states = await toggles.evaluateAll((items) =>
    items.map((item) => ({
      label: (
        item.getAttribute("aria-label") ||
        item.textContent ||
        item.title ||
        ""
      ).trim(),
      expanded: item.getAttribute("aria-expanded") === "true",
    })),
  );
  return {
    available: true,
    expanded: states.filter((item) => item.expanded).length,
    total,
    labels: states,
  };
}

async function inspectLayout(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        rect.width > 0 &&
        rect.height > 0
      );
    };
    const labelFor = (element) => {
      const labelledBy = element.getAttribute("aria-labelledby");
      const labelledText = labelledBy
        ?.split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() || "")
        .filter(Boolean)
        .join(" ");
      return (
        element.getAttribute("aria-label") ||
        labelledText ||
        element.labels?.[0]?.textContent?.trim() ||
        element.getAttribute("alt") ||
        element.getAttribute("title") ||
        element.textContent?.trim() ||
        element.getAttribute("placeholder") ||
        element.getAttribute("value") ||
        ""
      )
        .replace(/\s+/g, " ")
        .slice(0, 100);
    };
    const describe = (element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        label: labelFor(element),
        className:
          typeof element.className === "string"
            ? element.className.slice(0, 140)
            : "",
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          right: Math.round(rect.right),
          bottom: Math.round(rect.bottom),
        },
      };
    };
    const allVisible = [...document.querySelectorAll("body *")].filter(visible);
    const interactive = [
      ...new Set(
        [
          ...document.querySelectorAll(
            'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [tabindex]:not([tabindex="-1"])',
          ),
        ].filter(visible),
      ),
    ];
    const documentScrollWidth = Math.max(
      root.scrollWidth,
      body?.scrollWidth || 0,
    );
    const viewportOverflow = allVisible
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          style.position !== "fixed" &&
          (rect.left < -1 || rect.right > innerWidth + 1)
        );
      })
      .slice(0, 30)
      .map(describe);
    const clippedContainers = allVisible
      .filter((element) => {
        if (element.scrollWidth <= element.clientWidth + 2) return false;
        const overflowX = getComputedStyle(element).overflowX;
        return (
          overflowX === "hidden" ||
          overflowX === "clip" ||
          overflowX === "visible"
        );
      })
      .slice(0, 30)
      .map((element) => ({
        ...describe(element),
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        overflowX: getComputedStyle(element).overflowX,
      }));
    const touchTargets = interactive
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width < 44 || rect.height < 44;
      })
      .slice(0, 80)
      .map((element) => ({
        ...describe(element),
        display: getComputedStyle(element).display,
        inlineTextLink:
          element.tagName === "A" &&
          ["inline", "inline-block"].includes(
            getComputedStyle(element).display,
          ),
      }));
    const focusable = interactive.filter((element) => {
      if (
        element.matches(":disabled") ||
        element.getAttribute("aria-disabled") === "true"
      )
        return false;
      const tabindex = element.getAttribute("tabindex");
      return tabindex == null || Number(tabindex) >= 0;
    });
    const unnamedControls = interactive
      .filter((element) => !labelFor(element))
      .map(describe);
    const positiveTabIndex = focusable
      .filter((element) => Number(element.getAttribute("tabindex")) > 0)
      .map(describe);
    const ids = [...document.querySelectorAll("[id]")].map(
      (element) => element.id,
    );
    const sidebar = document.querySelector(
      'aside[aria-label="Learner navigation"]',
    );
    const sidebarNav = sidebar?.querySelector("nav");
    return {
      viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
      document: {
        clientWidth: root.clientWidth,
        scrollWidth: documentScrollWidth,
        scrollHeight: Math.max(root.scrollHeight, body?.scrollHeight || 0),
      },
      horizontalOverflow: documentScrollWidth > root.clientWidth + 1,
      viewportOverflow,
      clippedContainers,
      touchTargetMinimum: 44,
      interactiveCount: interactive.length,
      undersizedTouchTargets: touchTargets,
      focusableCount: focusable.length,
      unnamedControls,
      positiveTabIndex,
      mainCount: document.querySelectorAll("main").length,
      h1Count: document.querySelectorAll("h1").length,
      duplicateIds: [
        ...new Set(ids.filter((id, index) => ids.indexOf(id) !== index)),
      ],
      imagesWithoutAlt: [...document.querySelectorAll("img:not([alt])")].map(
        describe,
      ),
      sidebar: sidebar
        ? {
            visible: visible(sidebar),
            rect: describe(sidebar).rect,
            navigationClientHeight: sidebarNav?.clientHeight ?? null,
            navigationScrollHeight: sidebarNav?.scrollHeight ?? null,
            navigationOverflowY: sidebarNav
              ? getComputedStyle(sidebarNav).overflowY
              : null,
          }
        : null,
    };
  });
}

async function inspectKeyboardFocus(page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  const expectedSamples = Math.min(
    await page
      .locator(
        'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
      )
      .count(),
    24,
  );
  const sequence = [];
  for (let index = 0; index < expectedSamples; index += 1) {
    await page.keyboard.press("Tab");
    const item = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement) || element === document.body)
        return null;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const labelledBy = element.getAttribute("aria-labelledby");
      const label = (
        element.getAttribute("aria-label") ||
        (labelledBy ? document.getElementById(labelledBy)?.textContent : "") ||
        element.textContent ||
        element.getAttribute("placeholder") ||
        element.getAttribute("title") ||
        ""
      )
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 100);
      const outlineWidth = Number.parseFloat(style.outlineWidth) || 0;
      const hasIndicator =
        (style.outlineStyle !== "none" && outlineWidth > 0) ||
        (style.boxShadow !== "none" && style.boxShadow !== "") ||
        element.matches(":focus-visible");
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        label,
        focusVisible: element.matches(":focus-visible"),
        hasIndicator,
        withinViewport:
          rect.left >= -1 &&
          rect.right <= innerWidth + 1 &&
          rect.top >= -1 &&
          rect.bottom <= innerHeight + 1,
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      };
    });
    if (!item) break;
    sequence.push(item);
  }
  return {
    sampled: sequence.length,
    sequence,
    unnamed: sequence.filter((item) => !item.label),
    outsideViewportAfterFocus: sequence.filter((item) => !item.withinViewport),
    possibleMissingIndicators: sequence.filter((item) => !item.hasIndicator),
  };
}

function attachDiagnostics(page, diagnostics) {
  page.on("console", (message) => {
    if (!["error", "warning"].includes(message.type())) return;
    diagnostics.push({
      type: `console.${message.type()}`,
      url: page.url(),
      text: message.text(),
      location: message.location(),
    });
  });
  page.on("pageerror", (error) => {
    diagnostics.push({
      type: "pageerror",
      url: page.url(),
      text: error.message,
    });
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    diagnostics.push({
      type: "http",
      url: page.url(),
      requestUrl: response.url(),
      status: response.status(),
    });
  });
  page.on("requestfailed", (request) => {
    const sameOrigin = safeOrigin(request.url()) === safeOrigin(baseUrl);
    const guardedMutation =
      sameOrigin &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method().toUpperCase());
    if (guardedMutation) return;
    diagnostics.push({
      type: "requestfailed",
      url: page.url(),
      requestUrl: request.url(),
      method: request.method(),
      text: request.failure()?.errorText ?? "Request failed",
    });
  });
}

async function prepareReferences(outputDirectory, selectedTargets) {
  const source = process.env.QA_DESIGN_REFERENCE_DIR
    ? path.resolve(process.cwd(), process.env.QA_DESIGN_REFERENCE_DIR)
    : null;
  const records = [];
  if (!source) {
    return selectedTargets.map((item) => ({
      targetId: item.id,
      file: item.reference,
      available: false,
      copiedTo: null,
      reason: "QA_DESIGN_REFERENCE_DIR was not set.",
    }));
  }
  const destination = path.join(outputDirectory, "references");
  await mkdir(destination);
  for (const item of selectedTargets) {
    const sourcePath = path.join(source, item.reference);
    const destinationPath = path.join(destination, item.reference);
    try {
      await access(sourcePath);
      await copyFile(sourcePath, destinationPath);
      records.push({
        targetId: item.id,
        file: item.reference,
        available: true,
        copiedTo: path.join("references", item.reference).replaceAll("\\", "/"),
        reason: null,
      });
    } catch {
      records.push({
        targetId: item.id,
        file: item.reference,
        available: false,
        copiedTo: null,
        reason: `Reference not found at ${sourcePath}.`,
      });
    }
  }
  return records;
}

function buildReport({
  browserVersion,
  executablePath,
  outputDirectory,
  routeResolution,
  referenceFiles,
  records,
  blockedMutations,
  selectedTargets,
  selectedProfiles,
}) {
  const captured = records.filter((record) => record.status === "captured");
  const failed = records.filter((record) => record.status === "failed");
  const skipped = records.filter((record) => record.status === "skipped");
  const pageErrors = captured.flatMap((record) =>
    record.diagnostics.filter((item) => item.type === "pageerror"),
  );
  const consoleErrors = captured.flatMap((record) =>
    record.diagnostics.filter((item) => item.type === "console.error"),
  );
  const httpErrors = captured.flatMap((record) =>
    record.diagnostics.filter((item) => item.type === "http"),
  );
  const overflowRecords = captured.filter(
    (record) => record.layout.horizontalOverflow,
  );
  const viewportMismatches = captured.filter(
    (record) => !record.viewportMatches,
  );
  const unnamedControlRecords = captured.filter(
    (record) => record.layout.unnamedControls.length,
  );
  const focusFindingRecords = captured.filter(
    (record) =>
      record.focus.unnamed.length ||
      record.focus.outsideViewportAfterFocus.length ||
      record.focus.possibleMissingIndicators.length,
  );
  const touchTargetFindingCount = captured.reduce(
    (sum, record) => sum + record.layout.undersizedTouchTargets.length,
    0,
  );
  const strictFailureCount =
    failed.length +
    skipped.length +
    pageErrors.length +
    consoleErrors.length +
    httpErrors.length +
    overflowRecords.length +
    viewportMismatches.length +
    unnamedControlRecords.length;
  return {
    generatedAt: new Date().toISOString(),
    baseUrl,
    outputDirectory,
    browser: { version: browserVersion, executablePath },
    safety: {
      authenticatedAs: learnerEmail,
      readOnlyCapture: true,
      mutationPolicy:
        "After authentication, same-origin POST, PATCH, PUT and DELETE requests are aborted. No links that create records are clicked and no content is seeded.",
      blockedMutations,
    },
    profiles: selectedProfiles,
    targets: selectedTargets,
    routeResolution,
    referenceFiles,
    summary: {
      targetCount: selectedTargets.length,
      profileCount: selectedProfiles.length,
      expectedCaptureCount: selectedTargets.length * selectedProfiles.length,
      captured: captured.length,
      failed: failed.length,
      skipped: skipped.length,
      pageErrorCount: pageErrors.length,
      consoleErrorCount: consoleErrors.length,
      httpErrorCount: httpErrors.length,
      horizontalOverflowCount: overflowRecords.length,
      viewportMismatchCount: viewportMismatches.length,
      unnamedControlRecordCount: unnamedControlRecords.length,
      focusFindingRecordCount: focusFindingRecords.length,
      touchTargetFindingCount,
      blockedMutationCount: blockedMutations.length,
      strictMode: strict,
      strictFailureCount,
    },
    findings: {
      failed,
      skipped,
      pageErrors,
      consoleErrors,
      httpErrors,
      horizontalOverflow: overflowRecords.map(recordKey),
      viewportMismatches: viewportMismatches.map(recordKey),
      unnamedControls: unnamedControlRecords.map((record) => ({
        ...recordKey(record),
        controls: record.layout.unnamedControls,
      })),
      focus: focusFindingRecords.map((record) => ({
        ...recordKey(record),
        unnamed: record.focus.unnamed,
        outsideViewportAfterFocus: record.focus.outsideViewportAfterFocus,
        possibleMissingIndicators: record.focus.possibleMissingIndicators,
      })),
    },
    records,
  };
}

function recordKey(record) {
  return {
    targetId: record.targetId,
    slug: record.slug,
    profile: record.profile.id,
    route: record.route,
    screenshot: record.screenshot,
  };
}

async function writeReports(outputDirectory, report) {
  await writeFile(
    path.join(outputDirectory, "design-reference-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  await writeFile(
    path.join(outputDirectory, "design-reference-report.md"),
    renderMarkdownReport(report),
  );
}

function renderMarkdownReport(report) {
  const lines = [
    "# PrepNova design-reference QA",
    "",
    `Generated: ${report.generatedAt}`,
    "",
    `Captured ${report.summary.captured} of ${report.summary.expectedCaptureCount} target/profile combinations.`,
    "",
    `The post-login mutation guard blocked ${report.summary.blockedMutationCount} write request(s).`,
    "",
    "| Target | Profile | Route | Result | Overflow | Touch findings | Focus findings | Screenshot |",
    "| --- | --- | --- | --- | ---: | ---: | ---: | --- |",
  ];
  for (const record of report.records) {
    const touch = record.layout?.undersizedTouchTargets.length ?? 0;
    const focus = record.focus
      ? record.focus.unnamed.length +
        record.focus.outsideViewportAfterFocus.length +
        record.focus.possibleMissingIndicators.length
      : 0;
    const screenshot = record.screenshot ? `[open](${record.screenshot})` : "—";
    lines.push(
      `| ${record.targetId} ${record.title} | ${record.profile.id} | ${record.route ?? "unresolved"} | ${record.status} | ${record.layout?.horizontalOverflow ? "yes" : "no"} | ${touch} | ${focus} | ${screenshot} |`,
    );
  }
  lines.push(
    "",
    "## Notes",
    "",
    "- Touch findings use a 44 × 44 CSS-pixel heuristic and include inline links as advisory findings.",
    "- Focus-indicator findings are computed from the first 24 keyboard-tab stops and are a review aid, not a complete WCAG determination.",
    "- Listening and Reading workspaces are captured only when the authenticated catalogs expose a real direct runner link.",
    "- The 1440 × 640 profile expands every desktop learner-navigation group before capture.",
    "",
  );
  return `${lines.join("\n")}\n`;
}

function filterById(items, requested) {
  if (!requested.length) return items;
  return items.filter(
    (item) => requested.includes(item.id) || requested.includes(item.slug),
  );
}

function splitEnv(name) {
  return (process.env[name] || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function safeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function safePageRoute(value) {
  try {
    const url = new URL(value);
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});

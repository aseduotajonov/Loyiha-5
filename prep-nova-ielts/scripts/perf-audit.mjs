import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (process.env.PERF_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const executablePath =
  process.env.QA_BROWSER_PATH ||
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const outputPath = path.resolve(
  process.cwd(),
  process.env.PERF_OUTPUT || "tmp/performance-audit.json",
);
const settleMs = Number(process.env.PERF_SETTLE_MS || 250);

const report = {
  baseUrl,
  generatedAt: new Date().toISOString(),
  browser: {},
  phases: [],
  requests: [],
  console: [],
  pageErrors: [],
};

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--disable-background-networking", "--disable-component-update"],
});

try {
  report.browser = {
    version: await browser.version(),
    executablePath,
  };

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });

  await page.addInitScript(() => {
    window.__PERF_AUDIT__ = { longTasks: [], layoutShifts: [], lcp: [] };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__PERF_AUDIT__.longTasks.push({
            startTime: entry.startTime,
            duration: entry.duration,
          });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__PERF_AUDIT__.layoutShifts.push({
              startTime: entry.startTime,
              value: entry.value,
            });
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__PERF_AUDIT__.lcp.push({
            startTime: entry.startTime,
            size: entry.size,
            element: entry.element?.tagName || null,
          });
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
  });

  let phaseName = "startup";
  const requestPhase = new WeakMap();

  page.on("request", (request) => requestPhase.set(request, phaseName));
  page.on("requestfinished", async (request) => {
    const response = await request.response().catch(() => null);
    const timing = request.timing();
    const sizes = await request.sizes().catch(() => null);
    const responseHeaders = response
      ? await response.allHeaders().catch(() => ({}))
      : {};
    const requestHeaders = await request.allHeaders().catch(() => ({}));
    const parsed = new URL(request.url());
    report.requests.push({
      phase: requestPhase.get(request) || phaseName,
      method: request.method(),
      url: parsed.pathname + parsed.search,
      resourceType: request.resourceType(),
      status: response?.status() ?? null,
      durationMs:
        timing.responseEnd >= 0 && timing.startTime >= 0
          ? round(timing.responseEnd)
          : null,
      ttfbMs:
        timing.responseStart >= 0 && timing.startTime >= 0
          ? round(timing.responseStart)
          : null,
      transferBytes: sizes?.responseBodySize ?? null,
      requestBytes: sizes?.requestHeadersSize
        ? sizes.requestHeadersSize + sizes.requestBodySize
        : (sizes?.requestBodySize ?? null),
      contentType: responseHeaders["content-type"] || null,
      contentLength: numberOrNull(responseHeaders["content-length"]),
      cacheControl: responseHeaders["cache-control"] || null,
      serverTiming: responseHeaders["server-timing"] || null,
      nextRouterPrefetch: requestHeaders["next-router-prefetch"] || null,
      purpose: requestHeaders.purpose || requestHeaders["sec-purpose"] || null,
    });
  });
  page.on("requestfailed", (request) => {
    const parsed = new URL(request.url());
    report.requests.push({
      phase: requestPhase.get(request) || phaseName,
      method: request.method(),
      url: parsed.pathname + parsed.search,
      resourceType: request.resourceType(),
      status: null,
      failure: request.failure()?.errorText || "request failed",
    });
  });
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) {
      report.console.push({
        phase: phaseName,
        type: message.type(),
        text: message.text(),
      });
    }
  });
  page.on("pageerror", (error) => {
    report.pageErrors.push({
      phase: phaseName,
      message: error.message,
      stack: error.stack,
    });
  });

  async function runPhase(name, action, options = {}) {
    phaseName = name;
    console.log(`START ${name}`);
    const requestStart = report.requests.length;
    const startedAt = performance.now();
    let error = null;

    try {
      await action();
      if (options.waitForPath) {
        await page.waitForURL((url) => url.pathname === options.waitForPath, {
          timeout: 15_000,
        });
      }
      if (options.waitForHeading !== false) {
        await page
          .locator("h1")
          .first()
          .waitFor({ state: "visible", timeout: 15_000 });
      }
      await page.waitForTimeout(settleMs);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }

    const elapsedMs = round(performance.now() - startedAt);
    const metrics = await collectPageMetrics(page).catch(() => null);
    const phaseRequests = report.requests.slice(requestStart);
    report.phases.push({
      name,
      elapsedMs,
      error,
      url: page.url(),
      requestCount: phaseRequests.length,
      transferBytes: phaseRequests.reduce(
        (sum, request) => sum + (request.transferBytes || 0),
        0,
      ),
      slowestRequests: [...phaseRequests]
        .filter(
          (request) =>
            request.durationMs !== null && request.durationMs !== undefined,
        )
        .sort((a, b) => b.durationMs - a.durationMs)
        .slice(0, 8)
        .map(
          ({
            url,
            resourceType,
            status,
            durationMs,
            ttfbMs,
            transferBytes,
          }) => ({
            url,
            resourceType,
            status,
            durationMs,
            ttfbMs,
            transferBytes,
          }),
        ),
      metrics,
    });
    report.summary = summarize(report);
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
    console.log(
      `END ${name} elapsed=${elapsedMs}ms requests=${phaseRequests.length}${error ? ` error=${error}` : ""}`,
    );
    phaseName = "idle";
  }

  async function clickRoute(route) {
    const link = page.locator(`a[href="${route}"]`).first();
    await link.waitFor({ state: "visible", timeout: 8_000 });
    await Promise.all([
      page.waitForURL((url) => url.pathname === route, { timeout: 15_000 }),
      link.click(),
    ]);
  }

  await runPhase(
    "anonymous:homepage:cold",
    () =>
      page.goto(`${baseUrl}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      }),
    { waitForPath: "/" },
  );
  await runPhase(
    "anonymous:homepage-to-login",
    async () => {
      const signIn = page.locator('a[href^="/login"]').first();
      await Promise.all([
        page.waitForURL((url) => url.pathname === "/login", {
          timeout: 30_000,
        }),
        signIn.click(),
      ]);
    },
    { waitForPath: "/login", waitForHeading: false },
  );

  await runPhase(
    "auth:login",
    async () => {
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
          const session = await fetch("/api/auth/session").then((item) =>
            item.json(),
          );
          return Boolean(session.user?.id);
        },
        { csrfToken: csrf.csrfToken, base: baseUrl },
      );
      if (!authenticated)
        throw new Error("Demo learner authentication failed.");
    },
    { waitForHeading: false },
  );

  await runPhase(
    "authenticated:dashboard:document",
    () =>
      page.goto(`${baseUrl}/dashboard`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      }),
    { waitForPath: "/dashboard" },
  );

  const routeFlow = [
    ["route:dashboard-to-tests", "/tests"],
    ["route:tests-to-listening", "/tests/listening"],
    ["route:listening-to-dashboard", "/dashboard"],
    ["route:dashboard-to-reading", "/tests/reading"],
    ["route:reading-to-writing", "/writing"],
    ["route:writing-to-speaking", "/speaking"],
    ["route:speaking-to-results", "/progress"],
    ["route:results-to-dashboard", "/dashboard"],
  ];

  for (const [name, route] of routeFlow) {
    await runPhase(name, () => clickRoute(route), { waitForPath: route });
  }

  await runPhase(
    "history:back",
    () => page.goBack({ waitUntil: "domcontentloaded" }),
    {
      waitForPath: "/progress",
    },
  );
  await runPhase(
    "history:forward",
    () => page.goForward({ waitUntil: "domcontentloaded" }),
    {
      waitForPath: "/dashboard",
    },
  );
  await runPhase(
    "authenticated:dashboard:refresh",
    () => page.reload({ waitUntil: "domcontentloaded", timeout: 30_000 }),
    { waitForPath: "/dashboard" },
  );

  report.summary = summarize(report);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report.summary, null, 2));
  console.log(`Performance report written to ${outputPath}`);
} finally {
  await browser.close();
}

async function collectPageMetrics(page) {
  return page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation").at(-1);
    const resources = performance.getEntriesByType("resource");
    const audit = window.__PERF_AUDIT__ || {
      longTasks: [],
      layoutShifts: [],
      lcp: [],
    };
    const scripts = resources.filter(
      (entry) => entry.initiatorType === "script",
    );
    const fonts = resources.filter(
      (entry) =>
        entry.initiatorType === "css" &&
        /\.(woff2?|ttf|otf)(\?|$)/i.test(entry.name),
    );
    const images = resources.filter((entry) => entry.initiatorType === "img");

    return {
      navigation: navigation
        ? {
            type: navigation.type,
            ttfbMs: Math.round(navigation.responseStart * 10) / 10,
            domContentLoadedMs:
              Math.round(navigation.domContentLoadedEventEnd * 10) / 10,
            loadMs: Math.round(navigation.loadEventEnd * 10) / 10,
            transferBytes: navigation.transferSize,
            encodedBytes: navigation.encodedBodySize,
            decodedBytes: navigation.decodedBodySize,
          }
        : null,
      firstContentfulPaintMs:
        performance.getEntriesByName("first-contentful-paint").at(-1)
          ?.startTime ?? null,
      largestContentfulPaintMs: audit.lcp.at(-1)?.startTime ?? null,
      cumulativeLayoutShift: audit.layoutShifts.reduce(
        (sum, entry) => sum + entry.value,
        0,
      ),
      longTaskCount: audit.longTasks.length,
      longTaskTotalMs: audit.longTasks.reduce(
        (sum, entry) => sum + entry.duration,
        0,
      ),
      resourceCount: resources.length,
      scriptCount: scripts.length,
      scriptTransferBytes: scripts.reduce(
        (sum, entry) => sum + (entry.transferSize || 0),
        0,
      ),
      fontCount: fonts.length,
      fontTransferBytes: fonts.reduce(
        (sum, entry) => sum + (entry.transferSize || 0),
        0,
      ),
      imageCount: images.length,
      imageTransferBytes: images.reduce(
        (sum, entry) => sum + (entry.transferSize || 0),
        0,
      ),
    };
  });
}

function summarize(value) {
  const phaseSummary = value.phases.map((phase) => ({
    name: phase.name,
    elapsedMs: phase.elapsedMs,
    requestCount: phase.requestCount,
    transferBytes: phase.transferBytes,
    error: phase.error,
    slowest: phase.slowestRequests[0] || null,
  }));
  const requestCounts = new Map();
  for (const request of value.requests) {
    const normalized = `${request.method} ${request.url.replace(/([?&])_rsc=[^&]+(&|$)/, "$1").replace(/[?&]$/, "")}`;
    requestCounts.set(normalized, (requestCounts.get(normalized) || 0) + 1);
  }

  return {
    phases: phaseSummary,
    slowestRequests: [...value.requests]
      .filter(
        (request) =>
          request.durationMs !== null && request.durationMs !== undefined,
      )
      .sort((a, b) => b.durationMs - a.durationMs)
      .slice(0, 15),
    repeatedRequests: [...requestCounts.entries()]
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([request, count]) => ({ request, count })),
    consoleErrorCount: value.console.filter(
      (message) => message.type === "error",
    ).length,
    consoleWarningCount: value.console.filter(
      (message) => message.type === "warning",
    ).length,
    pageErrorCount: value.pageErrors.length,
  };
}

function numberOrNull(value) {
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function round(value) {
  return Math.round(value * 10) / 10;
}

import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const baseUrl = (process.env.QA_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const focusOnly = process.env.QA_FOCUS_ONLY === "true";
const smokeOnly = process.env.QA_SMOKE_ONLY === "true";
const browserFilter = process.env.QA_BROWSER?.toLowerCase();
const outputDirectory = path.join(process.cwd(), "verification-responsive");
const viewports = [320, 360, 390, 430, 768, 1024, 1280, 1440];
const publicRoutes = [
  "/",
  "/pricing",
  "/features",
  "/faq",
  "/login",
  "/register",
  "/forgot-password",
];
const learnerRoutes = [
  "/dashboard",
  "/tests",
  "/tests/diagnostic",
  "/tests/listening",
  "/tests/reading",
  "/writing",
  "/speaking",
  "/full-mock",
  "/progress",
  "/study-plan",
  "/vocabulary",
  "/mistakes",
  "/reports",
  "/resources",
  "/articles",
  "/messages",
  "/community",
  "/help",
  "/profile",
  "/billing",
  "/notifications",
  "/writing/submissions",
];
const browserCandidates = [
  {
    name: "edge",
    executable: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  },
  {
    name: "chrome",
    executable: "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  },
];

class CdpClient {
  constructor(webSocketUrl) {
    this.socket = new WebSocket(webSocketUrl);
    this.socket.binaryType = "arraybuffer";
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.diagnostics = [];
    this.currentRoute = null;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Timed out opening the CDP WebSocket.")),
        15_000,
      );
      this.socket.addEventListener(
        "open",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      this.socket.addEventListener(
        "error",
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
        { once: true },
      );
    });
    this.socket.addEventListener("message", async (event) => {
      const raw =
        typeof event.data === "string"
          ? event.data
          : event.data instanceof ArrayBuffer
            ? new TextDecoder().decode(event.data)
            : event.data instanceof Blob
              ? await event.data.text()
              : String(event.data);
      const message = JSON.parse(raw);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timer);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      const callbacks = this.listeners.get(message.method) || [];
      for (const callback of callbacks) callback(message.params);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timed out waiting for CDP method ${method}.`));
      }, 30_000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, callback) {
    const callbacks = this.listeners.get(method) || [];
    callbacks.push(callback);
    this.listeners.set(method, callbacks);
  }

  waitFor(method, timeoutMs = 30_000) {
    return new Promise((resolve, reject) => {
      const callback = (params) => {
        clearTimeout(timer);
        const callbacks = this.listeners.get(method) || [];
        this.listeners.set(
          method,
          callbacks.filter((item) => item !== callback),
        );
        resolve(params);
      };
      const callbacks = this.listeners.get(method) || [];
      callbacks.push(callback);
      this.listeners.set(method, callbacks);
      const timer = setTimeout(
        () => reject(new Error(`Timed out waiting for ${method}.`)),
        timeoutMs,
      );
    });
  }

  close() {
    this.socket.close();
  }
}

async function waitForJson(url, timeoutMs = 15_000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw lastError || new Error(`Timed out waiting for ${url}.`);
}

async function openPage(port) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  }).then((response) => response.json());
  const client = new CdpClient(target.webSocketDebuggerUrl);
  await client.connect();
  await client.send("Page.enable");
  await client.send("Runtime.enable");
  await client.send("Log.enable");
  await client.send("Network.enable");
  client.on("Runtime.exceptionThrown", (params) => {
    client.diagnostics.push({
      route: client.currentRoute,
      type: "exception",
      text:
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        "Uncaught browser exception",
    });
  });
  client.on("Runtime.consoleAPICalled", (params) => {
    if (!["error", "assert"].includes(params.type)) return;
    client.diagnostics.push({
      route: client.currentRoute,
      type: `console.${params.type}`,
      text: params.args
        .map((argument) => argument.value ?? argument.description ?? argument.type)
        .join(" ")
        .slice(0, 1000),
    });
  });
  client.on("Log.entryAdded", (params) => {
    if (params.entry?.level !== "error") return;
    client.diagnostics.push({
      route: client.currentRoute,
      type: "browser-log",
      text: String(params.entry.text || "Browser error log").slice(0, 1000),
    });
  });
  client.on("Network.loadingFailed", (params) => {
    if (params.canceled || params.errorText === "net::ERR_ABORTED") return;
    if (!["Document", "Script", "Stylesheet", "Fetch", "XHR"].includes(params.type)) return;
    client.diagnostics.push({
      route: client.currentRoute,
      type: "network-failure",
      text: params.errorText,
    });
  });
  return { client, targetId: target.id };
}

async function navigate(client, route, width) {
  client.currentRoute = route;
  await setViewport(client, width);
  const destination = `${baseUrl}${route}`;
  const navigation = await client.send("Page.navigate", { url: destination });
  if (navigation.errorText) throw new Error(`${route}: ${navigation.errorText}`);

  const started = Date.now();
  let loaded = false;
  while (Date.now() - started < 30_000) {
    const ready = await evaluate(
      client,
      `({ readyState: document.readyState, href: location.href })`,
    );
    if (["interactive", "complete"].includes(ready.readyState) && ready.href.startsWith(baseUrl)) {
      loaded = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!loaded) throw new Error(`${route}: timed out waiting for the rendered page.`);
  await new Promise((resolve) => setTimeout(resolve, 250));
}

async function setViewport(client, width) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: width <= 430 ? 900 : 1000,
    deviceScaleFactor: 1,
    mobile: width <= 430,
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
}

async function evaluate(client, expression, awaitPromise = false) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || "Browser evaluation failed.");
  }
  return result.result.value;
}

const inspectExpression = `(() => {
  const root = document.documentElement;
  const body = document.body;
  const visible = (element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
  };
  const overflowElements = [...document.querySelectorAll("body *")]
    .filter(visible)
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return style.position !== "fixed" && (rect.right > innerWidth + 1 || rect.left < -1);
    })
    .slice(0, 8)
    .map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        className: typeof element.className === "string" ? element.className.slice(0, 120) : "",
        left: Math.round(rect.left),
        right: Math.round(rect.right),
      };
    });
  const named = (element) => {
    const labelledBy = element.getAttribute("aria-labelledby");
    return Boolean(
      element.getAttribute("aria-label") ||
      element.labels?.length ||
      (labelledBy && document.getElementById(labelledBy)?.textContent?.trim()) ||
      element.textContent?.trim() ||
      element.getAttribute("alt") ||
      element.getAttribute("title") ||
      element.getAttribute("value")
    );
  };
  const unlabeledControls = [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea")]
    .filter(visible)
    .filter((element) => !named(element))
    .map((element) => element.outerHTML.slice(0, 180));
  const imagesWithoutAlt = [...document.querySelectorAll("img")]
    .filter((image) => !image.hasAttribute("alt"))
    .map((image) => image.outerHTML.slice(0, 180));
  const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
  const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  return {
    path: location.pathname + location.search,
    title: document.title,
    viewportWidth: innerWidth,
    scrollWidth: Math.max(root.scrollWidth, body?.scrollWidth || 0),
    horizontalOverflow: Math.max(root.scrollWidth, body?.scrollWidth || 0) > root.clientWidth + 1,
    overflowElements,
    mainCount: document.querySelectorAll("main").length,
    h1Count: document.querySelectorAll("h1").length,
    unlabeledControls,
    imagesWithoutAlt,
    duplicateIds,
  };
})()`;

async function inspectRoute(client, browserName, route, width) {
  await setViewport(client, width);
  const baseline = await evaluate(client, inspectExpression);

  const textZoom = await evaluate(
    client,
    `(async () => {
      document.documentElement.style.fontSize = "200%";
      await new Promise((resolve) => setTimeout(resolve, 100));
      const width = document.documentElement.clientWidth;
      const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0);
      document.documentElement.style.fontSize = "";
      return { width, scrollWidth, horizontalOverflow: scrollWidth > width + 1 };
    })()`,
    true,
  );

  const shouldCapture =
    (route === "/" && [320, 1440].includes(width)) ||
    (route === "/tests" && [390, 1280].includes(width)) ||
    (route === "/pricing" && [360, 1440].includes(width)) ||
    (route === "/dashboard" && [390, 1440].includes(width)) ||
    (route === "/tests/diagnostic" && [390, 1440].includes(width));

  let screenshot = null;
  if (shouldCapture) {
    const captured = await client.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
      fromSurface: true,
    });
    const safeRoute = route === "/" ? "home" : route.slice(1).replaceAll("/", "-");
    screenshot = `${browserName}-${safeRoute}-${width}.png`;
    await writeFile(path.join(outputDirectory, screenshot), Buffer.from(captured.data, "base64"));
  }

  return { browser: browserName, route, width, ...baseline, textZoom, screenshot };
}

async function loginDemoStudent(client) {
  await navigate(client, "/login", 390);
  return evaluate(
    client,
    `(async () => {
      const csrf = await fetch("/api/auth/csrf").then((response) => response.json());
      const body = new URLSearchParams({
        csrfToken: csrf.csrfToken,
        email: "student@prepnova.test",
        password: "StudentPass123!",
        callbackUrl: ${JSON.stringify(`${baseUrl}/dashboard`)},
        json: "true",
      });
      await fetch("/api/auth/callback/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      const session = await fetch("/api/auth/session").then((response) => response.json());
      return Boolean(session.user?.id);
    })()`,
    true,
  );
}

async function testMobileFocus(client) {
  const results = [];
  for (const route of ["/", "/dashboard"]) {
    await navigate(client, route, 390);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const trigger = await evaluate(
      client,
      `(() => {
        const buttons = [...document.querySelectorAll("button")];
        const button = ${JSON.stringify(route)} === "/"
          ? buttons.find((item) => /navigation menu/i.test(item.getAttribute("aria-label") || ""))
          : buttons.find((item) => /learner navigation/i.test(item.getAttribute("aria-label") || ""));
        if (!button) return null;
        button.scrollIntoView({ block: "center" });
        button.focus();
        button.click();
        return button.getAttribute("aria-label") || button.textContent?.trim() || "trigger";
      })()`,
    );
    if (!trigger) {
      results.push({ route, passed: false, reason: "No mobile menu/filter trigger found." });
      continue;
    }
    let opened = false;
    for (let attempt = 0; attempt < 3 && !opened; attempt += 1) {
      if (attempt > 0) {
        await evaluate(
          client,
          `(() => {
            const buttons = [...document.querySelectorAll("button")];
            const button = ${JSON.stringify(route)} === "/"
              ? buttons.find((item) => /navigation menu/i.test(item.getAttribute("aria-label") || ""))
              : buttons.find((item) => item.textContent?.trim() === "Filters");
            button?.focus();
            button?.click();
          })()`,
        );
      }
      for (let check = 0; check < 10; check += 1) {
        opened = await evaluate(
          client,
          `Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))`,
        );
        if (opened) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    const trap = opened
      ? await evaluate(
          client,
          `(() => {
            const openLayer = document.querySelector('[role="dialog"][aria-modal="true"]');
            const focusable = [...openLayer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
              .filter((element) => element.getClientRects().length > 0);
            const first = focusable[0];
            const last = focusable.at(-1);
            const initialFocusInside = openLayer.contains(document.activeElement);
            last?.focus();
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
            const wrapsForward = document.activeElement === first;
            first?.focus();
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
            const wrapsBackward = document.activeElement === last;
            return { open: true, initialFocusInside, wrapsForward, wrapsBackward };
          })()`,
        )
      : { open: false };
    if (opened) {
      await client.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Escape",
        code: "Escape",
      });
      await client.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" });
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
    const exit = await evaluate(
      client,
      `(() => {
        const buttons = [...document.querySelectorAll("button")];
        const trigger = ${JSON.stringify(route)} === "/"
          ? buttons.find((item) => /navigation menu/i.test(item.getAttribute("aria-label") || ""))
          : buttons.find((item) => item.textContent?.trim() === "Filters");
        return {
          closed: !document.querySelector('[role="dialog"][aria-modal="true"]'),
          focusRestored: document.activeElement === trigger,
        };
      })()`,
    );
    const passed =
      trap.open &&
      trap.initialFocusInside &&
      trap.wrapsForward &&
      trap.wrapsBackward &&
      exit.closed &&
      exit.focusRestored;
    results.push({ route, trigger, ...trap, ...exit, passed });
  }
  return results;
}

async function runBrowser(browser, index) {
  const profile = await mkdtemp(path.join(os.tmpdir(), `prepnova-${browser.name}-`));
  const port = 9320 + index;
  const processHandle = spawn(
    browser.executable,
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--remote-allow-origins=*",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore", windowsHide: true },
  );

  let client;
  try {
    await waitForJson(`http://127.0.0.1:${port}/json/version`);
    const page = await openPage(port);
    client = page.client;
    const records = [];
    if (!focusOnly) {
      for (const route of smokeOnly ? ["/"] : publicRoutes) {
        await navigate(client, route, viewports[0]);
        for (const width of viewports) {
          records.push(await inspectRoute(client, browser.name, route, width));
        }
      }

      const loggedIn = await loginDemoStudent(client);
      if (!loggedIn) throw new Error(`${browser.name}: demo student login failed.`);
      for (const route of smokeOnly ? ["/dashboard", "/tests"] : learnerRoutes) {
        await navigate(client, route, viewports[0]);
        for (const width of viewports) {
          records.push(await inspectRoute(client, browser.name, route, width));
        }
      }
    }

    const focusChecks = await testMobileFocus(client);
    return {
      browser: browser.name,
      records,
      focusChecks,
      diagnostics: client.diagnostics,
    };
  } finally {
    client?.close();
    processHandle.kill();
    await rm(profile, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const available = [];
  for (const browser of browserCandidates) {
    try {
      await import("node:fs/promises").then(({ access }) => access(browser.executable));
      if (!browserFilter || browser.name === browserFilter) available.push(browser);
    } catch {
      console.warn(`SKIP ${browser.name}: executable not found.`);
    }
  }
  if (!available.length) throw new Error("No supported Chromium browser was found.");

  const results = [];
  for (const [index, browser] of available.entries()) {
    console.log(`Testing ${browser.name}...`);
    try {
      results.push(await runBrowser(browser, index));
    } catch (error) {
      console.warn(`SKIP ${browser.name}: ${error instanceof Error ? error.message : error}`);
    }
  }
  if (!results.length) throw new Error("No Chromium browser completed the responsive checks.");

  const records = results.flatMap((result) => result.records);
  const overflowFailures = records.filter(
    (record) => record.horizontalOverflow || record.textZoom.horizontalOverflow,
  );
  const accessibilityFailures = records.filter(
    (record) =>
      record.mainCount !== 1 ||
      record.h1Count !== 1 ||
      record.unlabeledControls.length ||
      record.imagesWithoutAlt.length ||
      record.duplicateIds.length,
  );
  const focusFailures = results
    .flatMap((result) => result.focusChecks)
    .filter((item) => !item.passed);
  const browserDiagnostics = results.flatMap((result) =>
    result.diagnostics.map((diagnostic) => ({
      browser: result.browser,
      ...diagnostic,
    })),
  );
  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    viewports,
    browsers: results.map((result) => result.browser),
    checkedPages: records.length,
    overflowFailures,
    accessibilityFailures,
    focusChecks: results.flatMap((result) =>
      result.focusChecks.map((check) => ({ browser: result.browser, ...check })),
    ),
    browserDiagnostics,
    records,
  };
  const reportName = focusOnly ? "focus-report.json" : "responsive-report.json";
  await writeFile(path.join(outputDirectory, reportName), `${JSON.stringify(report, null, 2)}\n`);

  console.log(`Checked ${records.length} rendered page/viewport combinations.`);
  console.log(`Horizontal overflow failures: ${overflowFailures.length}.`);
  console.log(`Basic accessibility failures: ${accessibilityFailures.length}.`);
  console.log(`Mobile focus failures: ${focusFailures.length}.`);
  console.log(`Browser console/network failures: ${browserDiagnostics.length}.`);
  if (
    overflowFailures.length ||
    accessibilityFailures.length ||
    focusFailures.length ||
    browserDiagnostics.length
  ) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

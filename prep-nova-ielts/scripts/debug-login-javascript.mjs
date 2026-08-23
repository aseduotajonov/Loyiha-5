import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath:
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const exceptions = [];
const consoleErrors = [];

await cdp.send("Runtime.enable");
await cdp.send("Debugger.enable");
cdp.on("Runtime.exceptionThrown", (event) => {
  exceptions.push(event.exceptionDetails);
});
page.on("pageerror", (error) => {
  consoleErrors.push({ message: error.message, stack: error.stack });
});

try {
  await page.goto("http://127.0.0.1:3000/login", {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.waitForTimeout(5_000);
  const scripts = await page.locator("script").evaluateAll((elements) =>
    elements.map((element, index) => ({
      index,
      src: element.src || null,
      type: element.type || null,
      text: element.src ? null : element.textContent,
    })),
  );
  const syntax = [];
  for (const script of scripts.filter((item) => item.src?.includes("app/layout.js"))) {
    if (script.type && !["text/javascript", "application/javascript"].includes(script.type)) {
      continue;
    }
    let source = script.text ?? "";
    if (script.src) {
      const response = await context.request.get(script.src);
      source = await response.text();
      script.status = response.status();
      script.contentType = response.headers()["content-type"] || null;
    }
    try {
      new Function(source);
      syntax.push({
        index: script.index,
        src: script.src,
        status: script.status ?? null,
        contentType: script.contentType ?? null,
        valid: true,
        length: source.length,
      });
    } catch (error) {
      syntax.push({
        index: script.index,
        src: script.src,
        status: script.status ?? null,
        contentType: script.contentType ?? null,
        valid: false,
        length: source.length,
        error: error instanceof Error ? error.message : String(error),
        beginning: source.slice(0, 300),
        ending: source.slice(-300),
      });
    }
  }
  const exceptionSources = [];
  for (const item of exceptions) {
    const source = await cdp
      .send("Debugger.getScriptSource", { scriptId: item.scriptId })
      .catch(() => null);
    const lines = source?.scriptSource.split("\n") ?? [];
    exceptionSources.push({
      scriptId: item.scriptId,
      url: item.url,
      lineNumber: item.lineNumber,
      source: lines.slice(
        Math.max(item.lineNumber - 5, 0),
        item.lineNumber + 6,
      ),
    });
  }
  console.log(
    JSON.stringify(
      {
        url: page.url(),
        readyState: await page.evaluate(() => document.readyState),
        inputDisabled: await page
          .locator('input[name="email"]')
          .evaluate((element) => element.disabled),
        exceptions,
        exceptionSources,
        consoleErrors,
        syntax,
      },
      null,
      2,
    ),
  );
} finally {
  await context.close();
  await browser.close();
}

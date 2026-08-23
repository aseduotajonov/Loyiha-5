import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const baseUrl = (
  process.env.HERO_CAPTURE_URL || "http://127.0.0.1:3000"
).replace(/\/$/, "");
const outputDirectory = path.resolve(
  process.cwd(),
  process.env.HERO_CAPTURE_DIR || "hero-redesign-captures/before",
);
const executablePath =
  process.env.HERO_CAPTURE_BROWSER ||
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const viewports = [
  { width: 1440, height: 1000 },
  { width: 1280, height: 900 },
  { width: 1024, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 800 },
];

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true });
const records = [];

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(baseUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.locator("h1").waitFor({ state: "visible", timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
    await page
      .getByRole("status", { name: "Loading account menu" })
      .waitFor({ state: "hidden", timeout: 15_000 })
      .catch(() => undefined);
    await page.waitForTimeout(1_400);

    const metrics = await page.evaluate(() => {
      const root = document.documentElement;
      const hero =
        document.querySelector("[data-hero]") ||
        document.querySelector("main section");
      const headline = document.querySelector("h1");
      const preview = document.querySelector("[data-hero-preview]");
      const navbar = document.querySelector("header");
      const buttons = [...(hero?.querySelectorAll("a[href]") || [])].map(
        (item) => ({
          text: item.textContent?.trim() || "",
          rect: item.getBoundingClientRect().toJSON(),
        }),
      );
      return {
        viewport: { width: innerWidth, height: innerHeight },
        scrollWidth: root.scrollWidth,
        horizontalOverflow: root.scrollWidth > root.clientWidth + 1,
        navbar: navbar?.getBoundingClientRect().toJSON(),
        hero: hero?.getBoundingClientRect().toJSON(),
        headline: {
          text: headline?.textContent?.trim(),
          rect: headline?.getBoundingClientRect().toJSON(),
          fontSize: headline ? getComputedStyle(headline).fontSize : null,
          lineHeight: headline ? getComputedStyle(headline).lineHeight : null,
        },
        preview: preview?.getBoundingClientRect().toJSON() || null,
        buttons,
      };
    });

    const screenshot = `home-${viewport.width}x${viewport.height}.png`;
    await page.screenshot({
      path: path.join(outputDirectory, screenshot),
      fullPage: false,
    });
    records.push({ ...metrics, screenshot });
    await context.close();
  }
} finally {
  await browser.close();
}

await writeFile(
  path.join(outputDirectory, "capture-report.json"),
  `${JSON.stringify(records, null, 2)}\n`,
);
console.log(JSON.stringify({ outputDirectory, records }, null, 2));

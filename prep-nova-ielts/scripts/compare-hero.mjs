import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const executablePath =
  process.env.HERO_CAPTURE_BROWSER ||
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const beforePath = path.resolve(
  process.cwd(),
  process.env.HERO_BEFORE || "hero-redesign-captures/before/home-1440x1000.png",
);
const afterPath = path.resolve(
  process.cwd(),
  process.env.HERO_AFTER || "hero-redesign-captures/final/home-1440x1000.png",
);

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1200 },
  });
  const imageUrl = async (filePath) =>
    `data:image/png;base64,${(await readFile(filePath)).toString("base64")}`;
  const beforeUrl = await imageUrl(beforePath);
  const afterUrl = await imageUrl(afterPath);
  await page.setContent(`
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; background: #e9edf5; font-family: Arial, sans-serif; color: #17213f; }
      h1 { margin: 0; padding: 18px 24px; background: white; font-size: 22px; }
      main { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; }
      figure { margin: 0; border-radius: 12px; overflow: hidden; background: white; box-shadow: 0 8px 28px rgba(23,33,63,.12); }
      figcaption { padding: 12px 16px; font-size: 16px; font-weight: 700; }
      img { display: block; width: 100%; height: auto; }
    </style>
    <h1>PrepNova Hero — live browser comparison at 1440 × 1000</h1>
    <main>
      <figure><figcaption>Before</figcaption><img src="${beforeUrl}" alt="Before"></figure>
      <figure><figcaption>After</figcaption><img src="${afterUrl}" alt="After"></figure>
    </main>
  `);
  await page.waitForFunction(
    () =>
      [...document.images].every(
        (image) => image.complete && image.naturalWidth > 0,
      ),
    undefined,
    { timeout: 15_000 },
  );
  await page.screenshot({
    path: path.resolve(
      process.cwd(),
      "hero-redesign-captures/final/before-after-1440.png",
    ),
    fullPage: true,
  });
} finally {
  await browser.close();
}

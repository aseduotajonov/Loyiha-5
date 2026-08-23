import { chromium } from "playwright-core";

const baseUrl = (
  process.env.HERO_CAPTURE_URL || "http://127.0.0.1:3000"
).replace(/\/$/, "");
const executablePath =
  process.env.HERO_CAPTURE_BROWSER ||
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
const browser = await chromium.launch({ executablePath, headless: true });
const checks = {};

async function settle(page) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.locator("h1").waitFor({ state: "visible", timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page
    .getByRole("status", { name: "Loading account menu" })
    .waitFor({ state: "hidden", timeout: 15_000 })
    .catch(() => undefined);
  await page.waitForTimeout(1_200);
}

try {
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mobilePage = await mobileContext.newPage();
  await settle(mobilePage);
  const trigger = mobilePage.getByRole("button", {
    name: "Open navigation menu",
  });
  await trigger.click();
  const dialog = mobilePage.getByRole("dialog", { name: "Navigation menu" });
  await dialog.waitFor({ state: "visible" });
  await dialog
    .getByText("Loading account...")
    .waitFor({ state: "hidden", timeout: 15_000 })
    .catch(() => undefined);
  const focusables = dialog.locator(
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const firstFocusable = focusables.first();
  const lastFocusable = focusables.last();
  await lastFocusable.focus();
  await mobilePage.keyboard.press("Tab");
  const wrapsForward = await firstFocusable.evaluate(
    (element) => element === document.activeElement,
  );
  await firstFocusable.focus();
  await mobilePage.keyboard.press("Shift+Tab");
  const wrapsBackward = await lastFocusable.evaluate(
    (element) => element === document.activeElement,
  );
  checks.mobileMenu = await mobilePage.evaluate(() => {
    const menu = document.querySelector('[role="dialog"][aria-modal="true"]');
    return {
      dialogVisible: Boolean(menu),
      focusInside: Boolean(menu?.contains(document.activeElement)),
      bodyScrollLocked: document.body.style.overflow === "hidden",
      links: [...(menu?.querySelectorAll("a[href]") || [])].map((link) => ({
        text: link.textContent?.trim(),
        href: link.getAttribute("href"),
      })),
    };
  });
  checks.mobileMenu.trap = { wrapsForward, wrapsBackward };
  await mobilePage.keyboard.press("Escape");
  await mobilePage.waitForTimeout(100);
  checks.mobileMenu.escape = {
    closed: (await dialog.count()) === 0,
    focusReturned: await trigger.evaluate(
      (element) => element === document.activeElement,
    ),
    bodyScrollRestored: await mobilePage.evaluate(
      () => document.body.style.overflow !== "hidden",
    ),
  };
  checks.mobileStructure = await mobilePage.evaluate(() => ({
    h1Count: document.querySelectorAll("h1").length,
    mainCount: document.querySelectorAll("main").length,
    headline: document.querySelector("h1")?.textContent?.trim(),
    primaryHref: document
      .querySelector('[data-hero] a[href="/tests/diagnostic"]')
      ?.getAttribute("href"),
    secondaryHref: document
      .querySelector('[data-hero] a[href="/tests"]')
      ?.getAttribute("href"),
    horizontalOverflow:
      Math.max(
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ) >
      document.documentElement.clientWidth + 1,
  }));
  checks.mobileTextZoom = await mobilePage.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await new Promise((resolve) => setTimeout(resolve, 150));
    const result = {
      horizontalOverflow:
        Math.max(
          document.documentElement.scrollWidth,
          document.body.scrollWidth,
        ) >
        document.documentElement.clientWidth + 1,
      scrollWidth: Math.max(
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ),
      clientWidth: document.documentElement.clientWidth,
    };
    document.documentElement.style.fontSize = "";
    return result;
  });
  await mobileContext.close();

  const reducedContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const reducedPage = await reducedContext.newPage();
  await settle(reducedPage);
  checks.reducedMotion = await reducedPage.evaluate(() =>
    [".pn-hero-enter", ".pn-hero-preview-enter"].map((selector) => {
      const element = document.querySelector(selector);
      const style = element ? getComputedStyle(element) : null;
      return {
        selector,
        animationName: style?.animationName,
        opacity: style?.opacity,
        transform: style?.transform,
      };
    }),
  );
  await reducedContext.close();

  const desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const desktopPage = await desktopContext.newPage();
  await settle(desktopPage);
  checks.desktopAnonymous = await desktopPage.evaluate(() => ({
    navVisible:
      getComputedStyle(
        document.querySelector('nav[aria-label="Main navigation"]'),
      ).display !== "none",
    signInVisible: [...document.querySelectorAll("header a")].some(
      (link) =>
        link.textContent?.trim() === "Sign In" &&
        link.getBoundingClientRect().width > 0,
    ),
    startFreeVisible: [...document.querySelectorAll("header a")].some(
      (link) =>
        link.textContent?.trim().startsWith("Start Free") &&
        link.getBoundingClientRect().width > 0,
    ),
    headerHeight: document.querySelector("header")?.getBoundingClientRect()
      .height,
    horizontalOverflow:
      Math.max(
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ) >
      document.documentElement.clientWidth + 1,
  }));

  const authenticated = await desktopPage.evaluate(async (base) => {
    const csrf = await fetch("/api/auth/csrf").then((response) =>
      response.json(),
    );
    const response = await fetch("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        csrfToken: csrf.csrfToken,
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
  }, baseUrl);
  if (authenticated) {
    await settle(desktopPage);
    await desktopPage.waitForFunction(
      () =>
        [...document.querySelectorAll("header a")].some((link) =>
          ["Today", "Admin"].includes(link.textContent?.trim() || ""),
        ),
      undefined,
      { timeout: 15_000 },
    );
  }
  checks.desktopAuthenticated = await desktopPage.evaluate((loginSucceeded) => {
    const visibleText = [
      ...document.querySelectorAll("header a, header button"),
    ]
      .filter((item) => item.getBoundingClientRect().width > 0)
      .map((item) => item.textContent?.trim());
    return {
      loginSucceeded,
      visibleText,
      workspaceVisible:
        visibleText.includes("Today") || visibleText.includes("Admin"),
      signOutVisible: visibleText.includes("Sign out"),
      signInVisible: visibleText.includes("Sign In"),
    };
  }, authenticated);
  await desktopContext.close();
} finally {
  await browser.close();
}

console.log(JSON.stringify(checks, null, 2));

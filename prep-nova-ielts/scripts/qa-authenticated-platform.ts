import { getLearnerLibrary } from "../src/lib/learner-library";
import { prisma } from "../src/lib/prisma";

const baseUrl = (process.env.QA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

class Client {
  private cookies = new Map<string, string>();

  async request(route: string, init: RequestInit = {}, expected = [200]) {
    const headers = new Headers(init.headers);
    if (this.cookies.size)
      headers.set("cookie", [...this.cookies].map(([key, value]) => `${key}=${value}`).join("; "));
    const response = await fetch(`${baseUrl}${route}`, {
      ...init,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    this.capture(response);
    if (!expected.includes(response.status))
      throw new Error(`${route}: expected ${expected.join("/")}, received ${response.status}`);
    return response;
  }

  async login() {
    const csrfResponse = await this.request("/api/auth/csrf");
    const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
    await this.request(
      "/api/auth/callback/credentials",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          csrfToken,
          email: "student@prepnova.test",
          password: "StudentPass123!",
          callbackUrl: `${baseUrl}/dashboard`,
          json: "true",
        }),
      },
      [200, 302],
    );
    const session = (await (await this.request("/api/auth/session")).json()) as {
      user?: { id?: string };
    };
    if (!session.user?.id) throw new Error("Demo learner authentication failed.");
    return session.user.id;
  }

  private capture(response: Response) {
    const headers = response.headers as Headers & { getSetCookie?: () => string[] };
    const values =
      headers.getSetCookie?.() ?? (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);
    for (const value of values) {
      const pair = value.split(";", 1)[0];
      const position = pair.indexOf("=");
      if (position > 0) this.cookies.set(pair.slice(0, position), pair.slice(position + 1));
    }
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const anonymous = new Client();
  const protectedRoutes = [
    "/tests",
    "/resources",
    "/articles",
    "/messages",
    "/community",
    "/help",
    "/ask-ai",
  ];
  for (const route of protectedRoutes) {
    const response = await anonymous.request(route, {}, [307]);
    assert(
      response.headers.get("location")?.includes("/login"),
      `${route} did not redirect anonymous traffic to login.`,
    );
  }
  console.log("PASS new learner routes reject anonymous access");

  const learner = new Client();
  const userId = await learner.login();
  const routes = [
    "/dashboard",
    "/tests",
    "/tests/listening",
    "/tests/reading",
    "/writing",
    "/speaking",
    "/full-mock",
    "/progress",
    "/study-plan",
    "/vocabulary",
    "/resources",
    "/articles",
    "/messages",
    "/community",
    "/help",
    "/profile",
    "/billing",
    "/notifications",
    "/ask-ai",
  ];
  for (const route of routes) {
    const response = await learner.request(route);
    const contentType = response.headers.get("content-type") ?? "";
    assert(contentType.includes("text/html"), `${route} did not return an HTML page.`);
  }
  console.log(`PASS ${routes.length} authenticated learner routes render`);

  const context = (await (await learner.request("/api/learner-context")).json()) as {
    user?: { name?: string };
    plan?: { slug?: string };
    unreadNotifications?: number;
  };
  assert(context.user?.name, "Learner context omitted the account name.");
  assert(context.plan?.slug, "Learner context omitted the active plan.");
  assert(
    typeof context.unreadNotifications === "number",
    "Learner context omitted notification state.",
  );
  console.log("PASS authenticated shell context contract");

  const library = await getLearnerLibrary(userId);
  assert(
    library.items.every((item) => item.href.startsWith("/") && !item.href.startsWith("//")),
    "A library action is not a safe internal route.",
  );
  assert(
    new Set(library.items.map((item) => item.id)).size === library.items.length,
    "Library item identifiers are not unique.",
  );
  assert(
    library.stats.total === library.items.length,
    "Library totals do not match published items.",
  );
  console.log(`PASS real learner library contract (${library.items.length} published activities)`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());

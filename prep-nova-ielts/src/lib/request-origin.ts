const configuredUrlNames = ["NEXTAUTH_URL", "NEXT_PUBLIC_APP_URL", "APP_URL"] as const;

/**
 * Reject browser cross-origin mutations while keeping non-browser API/test clients usable.
 * Browsers send Origin for these POST/PATCH/DELETE requests and Sec-Fetch-Site gives us a
 * second signal when an intermediary strips Origin.
 */
export function hasTrustedRequestOrigin(request: Request) {
  const originHeader = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();

  if (!originHeader) {
    return fetchSite !== "cross-site";
  }

  const origin = parseOrigin(originHeader);
  if (!origin) return false;

  const allowedOrigins = new Set<string>();
  const requestOrigin = parseOrigin(request.url);
  if (requestOrigin) allowedOrigins.add(requestOrigin);

  for (const name of configuredUrlNames) {
    const configuredOrigin = parseOrigin(process.env[name]);
    if (configuredOrigin) allowedOrigins.add(configuredOrigin);
  }

  return allowedOrigins.has(origin);
}

function parseOrigin(value: string | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

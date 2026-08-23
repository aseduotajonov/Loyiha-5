const INTERNAL_ORIGIN = "https://prepnova.internal";
const AUTH_LOOP_PATHS = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
];

/**
 * Returns a same-origin path or the supplied fallback. Backslashes and encoded control/path
 * separators are rejected because browsers may normalize them into protocol-relative URLs.
 */
export function getSafeInternalPath<T extends string | null>(
  value: string | null | undefined,
  fallback: T,
): string | T {
  if (!value || value !== value.trim() || !value.startsWith("/")) return fallback;

  const decoded = repeatedlyDecode(value);
  if (
    !decoded ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    return fallback;
  }

  try {
    const url = new URL(value, INTERNAL_ORIGIN);
    if (
      url.origin !== INTERNAL_ORIGIN ||
      !url.pathname.startsWith("/") ||
      url.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Prevents successful authentication from redirecting straight back into an auth form. */
export function getSafePostAuthPath<T extends string | null>(
  value: string | null | undefined,
  fallback: T,
): string | T {
  const path = getSafeInternalPath(value, null);
  if (!path) return fallback;

  const pathname = new URL(path, INTERNAL_ORIGIN).pathname.replace(/\/+$/, "") || "/";
  const normalizedPathname = pathname.toLowerCase();
  return AUTH_LOOP_PATHS.some(
    (authPath) => normalizedPathname === authPath || normalizedPathname.startsWith(`${authPath}/`),
  )
    ? fallback
    : path;
}

function repeatedlyDecode(value: string) {
  let decoded = value;

  try {
    for (let index = 0; index < 3; index += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
    return decoded;
  } catch {
    return null;
  }
}

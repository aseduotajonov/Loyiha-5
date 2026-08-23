import assert from "node:assert/strict";
import test from "node:test";
import { getSafeInternalPath, getSafePostAuthPath } from "./safe-redirect";

test("accepts same-origin paths while retaining query and hash intent", () => {
  assert.equal(
    getSafePostAuthPath("/tests/diagnostic?mode=free#start", "/dashboard"),
    "/tests/diagnostic?mode=free#start",
  );
});

test("rejects absolute, protocol-relative, backslash, encoded, and malformed redirects", () => {
  const invalidValues = [
    "https://example.com",
    "//example.com/path",
    "/\\example.com/path",
    "/%5Cexample.com/path",
    "/%255Cexample.com/path",
    "/%2F%2Fexample.com/path",
    "/%2e%2e//example.com/path",
    "/%0Aexample.com",
    " /dashboard",
    "/%E0%A4%A",
  ];

  for (const value of invalidValues) {
    assert.equal(getSafeInternalPath(value, null), null, value);
  }
});

test("prevents post-authentication loops through auth forms", () => {
  for (const value of [
    "/login",
    "/login/help",
    "/register?next=/tests",
    "/forgot-password",
    "/reset-password/expired",
    "/onboarding",
    "/onboarding/step-2",
  ]) {
    assert.equal(getSafePostAuthPath(value, "/dashboard"), "/dashboard");
  }
});

test("uses the caller-provided fallback for absent values", () => {
  assert.equal(getSafeInternalPath(undefined, "/tests"), "/tests");
  assert.equal(getSafePostAuthPath(null, null), null);
});

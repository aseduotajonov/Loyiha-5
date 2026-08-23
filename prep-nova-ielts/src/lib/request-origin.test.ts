import assert from "node:assert/strict";
import test from "node:test";
import { hasTrustedRequestOrigin } from "./request-origin";

test("accepts the exact request origin", () => {
  const request = new Request("https://app.prepnova.local/api/example", {
    method: "POST",
    headers: { origin: "https://app.prepnova.local" },
  });
  assert.equal(hasTrustedRequestOrigin(request), true);
});

test("rejects a different origin and deceptive subdomain", () => {
  for (const origin of ["https://evil.example", "https://app.prepnova.local.evil.example"]) {
    const request = new Request("https://app.prepnova.local/api/example", {
      method: "POST",
      headers: { origin },
    });
    assert.equal(hasTrustedRequestOrigin(request), false);
  }
});

test("rejects a cross-site browser request when Origin is missing", () => {
  const request = new Request("https://app.prepnova.local/api/example", {
    method: "POST",
    headers: { "sec-fetch-site": "cross-site" },
  });
  assert.equal(hasTrustedRequestOrigin(request), false);
});

test("allows a non-browser client without browser provenance headers", () => {
  const request = new Request("https://app.prepnova.local/api/example", { method: "POST" });
  assert.equal(hasTrustedRequestOrigin(request), true);
});

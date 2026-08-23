import assert from "node:assert/strict";
import test from "node:test";
import { AttemptRequestTimeoutError, fetchAttemptRequest } from "./attempt-request";

test("attempt requests return successful responses", async () => {
  const response = await fetchAttemptRequest("data:text/plain,ok", {});
  assert.equal(await response.text(), "ok");
});

test("attempt requests abort after their deadline", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("Aborted", "AbortError"));
      });
    });

  try {
    await assert.rejects(fetchAttemptRequest("https://example.invalid", {}, 5), {
      name: AttemptRequestTimeoutError.name,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

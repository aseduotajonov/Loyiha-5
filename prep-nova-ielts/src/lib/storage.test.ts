import assert from "node:assert/strict";
import test from "node:test";
import { getSafeUploadExtension } from "./storage";

test("derives upload extensions from MIME rather than an untrusted filename", () => {
  assert.equal(getSafeUploadExtension("speaking", "audio/webm", ".bin"), ".webm");
  assert.equal(getSafeUploadExtension("writing", "image/jpeg", ".bin"), ".jpg");
  assert.equal(getSafeUploadExtension("listening", "audio/mp4; codecs=aac", ".bin"), ".m4a");
});

test("uses only a syntactically safe fallback for unknown MIME types", () => {
  assert.equal(getSafeUploadExtension("speaking", "application/octet-stream", ".webm"), ".webm");
  assert.throws(() =>
    getSafeUploadExtension("speaking", "application/octet-stream", ".html/path"),
  );
});

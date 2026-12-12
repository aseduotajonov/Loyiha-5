import assert from "node:assert/strict";
import test from "node:test";
import {
  presignQuery,
  r2KeyFromPublicUrl,
  readR2Config,
  signHeaders,
} from "./r2";

// Example values from the AWS S3 Signature Version 4 documentation.
const aws = {
  host: "examplebucket.s3.amazonaws.com",
  accessKeyId: "AKIAIOSFODNN7EXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  region: "us-east-1",
  service: "s3",
  now: new Date("2013-05-24T00:00:00Z"),
};

test("signs a ranged GET like the AWS documentation example", () => {
  const headers = signHeaders({
    ...aws,
    method: "GET",
    path: "/test.txt",
    headers: { Range: "bytes=0-9" },
    payloadHash:
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  });
  assert.match(
    headers.authorization,
    /SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/,
  );
});

test("signs a PUT with a body like the AWS documentation example", () => {
  const headers = signHeaders({
    ...aws,
    method: "PUT",
    path: "/test%24file.text",
    headers: {
      Date: "Fri, 24 May 2013 00:00:00 GMT",
      "x-amz-storage-class": "REDUCED_REDUNDANCY",
    },
    payloadHash:
      "44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072",
  });
  assert.match(
    headers.authorization,
    /Signature=98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd$/,
  );
});

test("presigns a URL like the AWS documentation example", () => {
  const query = presignQuery({
    ...aws,
    method: "GET",
    path: "/test.txt",
    expiresSeconds: 86400,
  });
  assert.match(
    query,
    /&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/,
  );
});

test("reads R2 settings only when all required values are present", () => {
  assert.equal(readR2Config({ R2_ACCOUNT_ID: "a" }), null);
  const config = readR2Config({
    R2_ACCOUNT_ID: "a",
    R2_ACCESS_KEY_ID: "b",
    R2_SECRET_ACCESS_KEY: "c",
    R2_PUBLIC_URL: "https://media.example.com/",
  });
  assert.equal(config?.bucket, "prepnova-uploads");
  assert.equal(config?.publicUrl, "https://media.example.com");
});

test("maps public URLs back to object keys inside the expected folder", () => {
  const config = readR2Config({
    R2_ACCOUNT_ID: "a",
    R2_ACCESS_KEY_ID: "b",
    R2_SECRET_ACCESS_KEY: "c",
    R2_PUBLIC_URL: "https://media.example.com",
  });
  assert.ok(config);
  assert.equal(
    r2KeyFromPublicUrl(
      config,
      "https://media.example.com/speaking/abc.webm",
      "speaking/",
    ),
    "speaking/abc.webm",
  );
  assert.equal(
    r2KeyFromPublicUrl(
      config,
      "https://media.example.com/writing/abc.png",
      "speaking/",
    ),
    null,
  );
  assert.equal(
    r2KeyFromPublicUrl(
      config,
      "https://other.example.com/speaking/abc.webm",
      "speaking/",
    ),
    null,
  );
  assert.equal(
    r2KeyFromPublicUrl(
      config,
      "https://media.example.com/speaking/%2E%2E/x",
      "speaking/",
    ),
    null,
  );
});

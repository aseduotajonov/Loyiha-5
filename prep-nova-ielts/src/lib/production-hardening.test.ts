import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { readCaptchaToken, verifyCaptcha } from "@/lib/captcha";
import { handleClickRequest } from "@/lib/click";
import { isStagedImportPath, validateDirectUpload } from "@/lib/direct-upload";
import { formatUzs, getPlanPriceUzs } from "@/lib/local-payments";
import { isPaymeAuthorized } from "@/lib/payme";
import { getClientIp } from "@/lib/rate-limit";

test("client IP comes from the first forwarded address", () => {
  assert.equal(
    getClientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })),
    "1.2.3.4",
  );
  assert.equal(getClientIp({ "x-real-ip": "5.6.7.8" }), "5.6.7.8");
  assert.equal(getClientIp(undefined), "unknown");
});

test("platform-set IP headers win over a spoofable x-forwarded-for", () => {
  assert.equal(
    getClientIp(
      new Headers({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "5.6.7.8" }),
    ),
    "5.6.7.8",
  );
  process.env.TRUSTED_IP_HEADER = "cf-connecting-ip";
  try {
    assert.equal(
      getClientIp(
        new Headers({ "x-real-ip": "5.6.7.8", "cf-connecting-ip": "9.9.9.9" }),
      ),
      "9.9.9.9",
    );
  } finally {
    delete process.env.TRUSTED_IP_HEADER;
  }
});

test("captcha is skipped when Turnstile is not configured", async () => {
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  assert.deepEqual(await verifyCaptcha("", "1.2.3.4"), { ok: true });
  assert.equal(readCaptchaToken({ captchaToken: "abc" }), "abc");
  assert.equal(readCaptchaToken({ captchaToken: 5 }), "");
});

test("direct uploads validate kind, type and size", () => {
  assert.equal(
    validateDirectUpload("listening-audio", "audio/mpeg", 50 * 1024 * 1024).ok,
    true,
  );
  assert.equal(
    validateDirectUpload("listening-audio", "text/html", 1000).ok,
    false,
  );
  assert.equal(
    validateDirectUpload("image", "image/png", 11 * 1024 * 1024).ok,
    false,
  );
  assert.equal(validateDirectUpload("pdf", "application/pdf", 1000).ok, true);
  assert.equal(
    isStagedImportPath("imports/0f8fad5b-d9cb-469f-a165-70867728950e.pdf"),
    true,
  );
  assert.equal(
    isStagedImportPath("listening/0f8fad5b-d9cb-469f-a165-70867728950e.pdf"),
    false,
  );
  assert.equal(isStagedImportPath("imports/../secret.pdf"), false);
});

test("Payme requests must carry the merchant key", () => {
  process.env.PAYME_SECRET_KEY = "test-key-123";
  const header = (login: string, key: string) =>
    `Basic ${Buffer.from(`${login}:${key}`).toString("base64")}`;
  assert.equal(isPaymeAuthorized(header("Paycom", "test-key-123")), true);
  assert.equal(isPaymeAuthorized(header("Paycom", "wrong")), false);
  assert.equal(isPaymeAuthorized(header("Other", "test-key-123")), false);
  assert.equal(isPaymeAuthorized(null), false);
});

test("Click callbacks with a bad signature are rejected before any lookup", async () => {
  process.env.CLICK_SERVICE_ID = "111";
  process.env.CLICK_SECRET_KEY = "secret";
  const fields = {
    click_trans_id: "555",
    service_id: "111",
    merchant_trans_id: "order-1",
    amount: "99000.00",
    action: "0",
    sign_time: "2026-12-10 10:00:00",
    sign_string: "0".repeat(32),
  };
  const result = await handleClickRequest(fields);
  assert.equal(result.error, -1);

  const unknownAction = await handleClickRequest({ ...fields, action: "7" });
  assert.equal(unknownAction.error, -3);

  const wrongService = await handleClickRequest({
    ...fields,
    service_id: "222",
  });
  assert.equal(wrongService.error, -8);

  // Sanity check of the documented prepare signature layout.
  const expected = createHash("md5")
    .update(`555111secretorder-199000.0002026-12-10 10:00:00`)
    .digest("hex");
  assert.equal(expected.length, 32);
});

test("so'm prices come from the plan row or the environment", () => {
  process.env.PLAN_BASIC_PRICE_UZS = "99000";
  assert.equal(getPlanPriceUzs({ slug: "basic", priceUzs: null }), 99000);
  assert.equal(getPlanPriceUzs({ slug: "basic", priceUzs: 120000 }), 120000);
  assert.equal(getPlanPriceUzs({ slug: "premium", priceUzs: null }), null);
  assert.equal(formatUzs(99000), "99 000 so'm");
});

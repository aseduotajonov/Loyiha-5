import assert from "node:assert/strict";
import test from "node:test";
import { getAuthSecret } from "./auth-secret";

const mutableEnvironment = process.env as Record<string, string | undefined>;

test("uses a stable local secret when development configuration is absent", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSecret = process.env.NEXTAUTH_SECRET;
  mutableEnvironment.NODE_ENV = "development";
  delete process.env.NEXTAUTH_SECRET;

  try {
    const first = getAuthSecret();
    const second = getAuthSecret();
    assert.equal(first, second);
    assert.ok((first?.length ?? 0) >= 32);
  } finally {
    restore("NODE_ENV", previousNodeEnv);
    restore("NEXTAUTH_SECRET", previousSecret);
  }
});

test("uses configured secrets and never falls back in production", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSecret = process.env.NEXTAUTH_SECRET;

  try {
    mutableEnvironment.NODE_ENV = "production";
    process.env.NEXTAUTH_SECRET = "configured-production-secret-value";
    assert.equal(getAuthSecret(), "configured-production-secret-value");

    delete process.env.NEXTAUTH_SECRET;
    assert.equal(getAuthSecret(), undefined);
  } finally {
    restore("NODE_ENV", previousNodeEnv);
    restore("NEXTAUTH_SECRET", previousSecret);
  }
});

function restore(
  name: "NODE_ENV" | "NEXTAUTH_SECRET",
  value: string | undefined,
) {
  if (value === undefined) delete process.env[name];
  else mutableEnvironment[name] = value;
}

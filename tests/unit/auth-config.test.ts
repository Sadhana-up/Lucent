import test from "node:test";
import assert from "node:assert/strict";

test("Better Auth refuses implicit linking into unverified local accounts", async () => {
  process.env.LUCENT_BUILD = "1";
  process.env.BETTER_AUTH_SECRET = "test-secret-please-only-for-unit-tests-123456";
  process.env.BETTER_AUTH_URL = "http://localhost";
  process.env.GOOGLE_CLIENT_ID = "test-google-client";
  process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";
  delete process.env.APPLE_CLIENT_ID;
  delete process.env.APPLE_CLIENT_SECRET;

  const mod = (await import("../../src/lib/auth")) as Record<string, unknown>;
  const auth = ((mod.auth ?? (mod.default as Record<string, unknown> | undefined)?.auth) as {
    options: {
      account?: {
        accountLinking?: {
          enabled?: boolean;
          trustedProviders?: string[];
          requireLocalEmailVerified?: boolean;
        };
      };
      socialProviders?: Record<string, { requireEmailVerification?: boolean }>;
      advanced?: { ipAddress?: { ipAddressHeaders?: string[] } };
    };
  });

  assert.ok(auth, "auth instance should load");
  const linking = auth.options.account?.accountLinking;
  assert.equal(linking?.requireLocalEmailVerified, true);
  assert.ok(linking?.trustedProviders?.includes("google"));
  assert.equal(linking?.trustedProviders?.includes("credential"), false);
  assert.equal(auth.options.socialProviders?.google?.requireEmailVerification, true);
  // Client-controlled X-Forwarded-For must not be trusted directly.
  assert.deepEqual(auth.options.advanced?.ipAddress?.ipAddressHeaders, ["x-real-ip"]);
});

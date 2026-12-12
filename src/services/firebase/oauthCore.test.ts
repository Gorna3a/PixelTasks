import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseOAuthCallbackUrl, validatePendingOAuth } from "./oauthCore.ts";

describe("parseOAuthCallbackUrl", () => {
  it("parses valid callback", () => {
    const r = parseOAuthCallbackUrl("pixeltasks://auth/callback?code=abc123&state=st1");
    assert.deepEqual(r, { code: "abc123", state: "st1" });
  });

  it("rejects non-pixeltasks URL", () => {
    assert.throws(() => parseOAuthCallbackUrl("https://example.com/callback?code=a&state=b"), /Not a PixelTasks OAuth callback/);
  });

  it("rejects malformed URL", () => {
    assert.throws(() => parseOAuthCallbackUrl("not a url"), /Invalid OAuth callback URL/);
  });

  it("rejects missing code/state", () => {
    assert.throws(() => parseOAuthCallbackUrl("pixeltasks://auth/callback?code=abc"), /missing required data/);
  });

  it("surfaces provider error", () => {
    assert.throws(() => parseOAuthCallbackUrl("pixeltasks://auth/callback?error=access_denied&error_description=User+denied"), /User denied/);
  });
});

describe("validatePendingOAuth", () => {
  const base = { provider: "google" as const, state: "s1", codeVerifier: "v1", createdAt: 1000 };

  it("accepts valid pending state", () => {
    const p = validatePendingOAuth(base, "s1", 2000);
    assert.equal(p.provider, "google");
  });

  it("rejects missing pending", () => {
    assert.throws(() => validatePendingOAuth(null, "s1", 2000), /NO_PENDING/);
  });

  it("rejects state mismatch", () => {
    assert.throws(() => validatePendingOAuth(base, "other", 2000), /did not match/);
  });

  it("rejects expired pending", () => {
    assert.throws(() => validatePendingOAuth(base, "s1", 1000 + 10 * 60 * 1000 + 1), /expired/);
  });

  it("rejects incomplete pending", () => {
    assert.throws(() => validatePendingOAuth({ ...base, codeVerifier: "" }, "s1", 2000), /incomplete/);
  });
});

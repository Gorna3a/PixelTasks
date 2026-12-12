import test from "node:test";
import assert from "node:assert/strict";
import { friendlyAuthErrorMessage } from "./firebase/auth.ts";

test("maps known Firebase auth errors to friendly messages", () => {
  assert.match(friendlyAuthErrorMessage({ code: "auth/invalid-email" }), /valid email/i);
  assert.match(friendlyAuthErrorMessage({ code: "auth/invalid-credential" }), /incorrect email or password/i);
  assert.match(friendlyAuthErrorMessage({ code: "auth/email-already-in-use" }), /already exists/i);
  assert.match(friendlyAuthErrorMessage({ code: "auth/weak-password" }), /6 characters/i);
  assert.match(friendlyAuthErrorMessage({ code: "auth/network-request-failed" }), /network/i);
  assert.match(friendlyAuthErrorMessage({ code: "auth/popup-closed-by-user" }), /cancelled/i);
});

test("falls back safely for unknown errors", () => {
  assert.equal(friendlyAuthErrorMessage(new Error("Boom")), "Boom");
  assert.match(friendlyAuthErrorMessage({ code: "auth/something-else" }), /failed|Boom|Authentication/i);
});

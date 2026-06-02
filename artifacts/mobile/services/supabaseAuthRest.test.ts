import assert from "node:assert/strict";

import {
  buildSupabaseAuthorizeUrl,
  mobileAuthCallbackUrl,
  normalizeSupabaseAuthError,
  normalizeSupabaseSession,
  parseSupabaseCallbackUrl,
} from "./supabaseAuthRest";

assert.equal(mobileAuthCallbackUrl(), "bitepilot://auth-callback");

const authorizeUrl = buildSupabaseAuthorizeUrl({
  url: "https://example.supabase.co/",
  provider: "google",
  redirectTo: "bitepilot://auth-callback",
  language: "fr",
});
assert.equal(
  authorizeUrl,
  "https://example.supabase.co/auth/v1/authorize?provider=google&redirect_to=bitepilot%3A%2F%2Fauth-callback",
);

assert.deepEqual(
  parseSupabaseCallbackUrl("bitepilot://auth-callback#access_token=abc&refresh_token=def&expires_in=3600&type=recovery"),
  { accessToken: "abc", refreshToken: "def", expiresIn: 3600, type: "recovery" },
);

assert.deepEqual(normalizeSupabaseAuthError({ msg: "User already registered" }), "email_taken");
assert.deepEqual(normalizeSupabaseAuthError({ error_description: "Invalid login credentials" }), "invalid_credentials");

const normalized = normalizeSupabaseSession(
  {
    access_token: "access",
    refresh_token: "refresh",
    expires_in: 3600,
    user: {
      id: "user-1",
      email: "alex@example.com",
      user_metadata: { full_name: "Alex", language: "en" },
      app_metadata: { provider: "email" },
    },
  },
  "email",
  "fr",
);

assert.equal(normalized.ok, true);
if (normalized.ok) {
  assert.equal(normalized.user.email, "alex@example.com");
  assert.equal(normalized.user.name, "Alex");
  assert.equal(normalized.user.language, "en");
  assert.equal(normalized.offline, false);
}

console.log("supabaseAuthRest tests passed");

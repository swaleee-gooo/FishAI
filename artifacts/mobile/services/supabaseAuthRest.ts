import type { ActivationLanguage } from "./activationFlow";

export type SupabaseAuthProvider = "email" | "apple" | "google";
export type SupabaseAuthError =
  | "invalid_email"
  | "weak_password"
  | "email_taken"
  | "invalid_credentials"
  | "email_confirmation_required"
  | "provider_unavailable"
  | "network";

export interface SupabaseMobileAuthUser {
  id: string;
  email: string;
  name: string | null;
  authProvider: SupabaseAuthProvider;
  language: ActivationLanguage;
}

export type SupabaseMobileAuthResult =
  | { ok: true; user: SupabaseMobileAuthUser; sessionToken: string; refreshToken: string | null; expiresAt: string; offline: false }
  | { ok: false; error: SupabaseAuthError };

interface SupabaseUser {
  id?: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}

interface SupabaseSessionShape {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: SupabaseUser;
}

export function buildSupabaseAuthorizeUrl(input: {
  url: string;
  provider: "apple" | "google";
  redirectTo: string;
  language: ActivationLanguage;
}) {
  const base = trimSupabaseUrl(input.url);

  const authorize = new URL(`${base}/auth/v1/authorize`);
  authorize.searchParams.set("provider", input.provider);
  authorize.searchParams.set("redirect_to", input.redirectTo);
  return authorize.toString();
}

export function mobileAuthCallbackUrl() {
  return process.env.EXPO_PUBLIC_AUTH_CALLBACK_URL?.trim() || "bitepilot://auth-callback";
}

export function parseSupabaseCallbackUrl(url: string) {
  const params = parseUrlParams(url);
  const accessToken = stringParam(params, "access_token");
  const refreshToken = stringParam(params, "refresh_token");
  const expiresIn = Number(stringParam(params, "expires_in") ?? 0);
  const type = stringParam(params, "type");
  const error = stringParam(params, "error") ?? stringParam(params, "error_description");

  if (error) return { error };
  if (!accessToken) return { error: "missing_access_token" };
  return {
    accessToken,
    refreshToken,
    expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600,
    type,
  };
}

export function normalizeSupabaseSession(
  raw: unknown,
  fallbackProvider: SupabaseAuthProvider,
  fallbackLanguage: ActivationLanguage,
): SupabaseMobileAuthResult {
  const data = raw as { session?: SupabaseSessionShape; user?: SupabaseUser } & SupabaseSessionShape;
  const session = data.session?.access_token ? data.session : data.access_token ? data : null;
  const user = session?.user ?? data.user;

  if (!session?.access_token || !user?.id || !user.email) {
    if (user?.id && user.email) return { ok: false, error: "email_confirmation_required" };
    return { ok: false, error: "network" };
  }

  const metadata = user.user_metadata ?? {};
  const appMetadata = user.app_metadata ?? {};
  const language = metadata.language === "en" || metadata.language === "fr" ? metadata.language : fallbackLanguage;
  const provider = appMetadata.provider === "apple" || appMetadata.provider === "google" || appMetadata.provider === "email"
    ? appMetadata.provider
    : fallbackProvider;
  const name = firstString(metadata.full_name, metadata.name, metadata.given_name);
  const expiresAt = session.expires_at
    ? new Date(session.expires_at * 1000).toISOString()
    : new Date(Date.now() + (session.expires_in ?? 3600) * 1000).toISOString();

  return {
    ok: true,
    offline: false,
    sessionToken: session.access_token,
    refreshToken: session.refresh_token ?? null,
    expiresAt,
    user: {
      id: user.id,
      email: user.email.trim().toLowerCase(),
      name,
      authProvider: provider,
      language,
    },
  };
}

export function normalizeSupabaseAuthError(raw: unknown): SupabaseAuthError {
  const data = raw as { msg?: unknown; message?: unknown; error?: unknown; error_description?: unknown };
  const message = firstString(data.msg, data.message, data.error_description, data.error)?.toLowerCase() ?? "";
  if (message.includes("already") || message.includes("registered")) return "email_taken";
  if (message.includes("invalid login") || message.includes("invalid credentials")) return "invalid_credentials";
  if (message.includes("password")) return "weak_password";
  if (message.includes("email")) return "invalid_email";
  if (message.includes("provider")) return "provider_unavailable";
  return "network";
}

export function supabaseHeaders(key: string, sessionToken?: string) {
  return {
    apikey: key,
    authorization: `Bearer ${sessionToken ?? key}`,
    "content-type": "application/json",
  };
}

export function trimSupabaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

function parseUrlParams(url: string) {
  const params = new URLSearchParams();
  const queryIndex = url.indexOf("?");
  const hashIndex = url.indexOf("#");
  for (const markerIndex of [queryIndex, hashIndex]) {
    if (markerIndex < 0) continue;
    const chunk = url.slice(markerIndex + 1).split("#")[0];
    for (const [key, value] of new URLSearchParams(chunk)) params.set(key, value);
  }
  return params;
}

function stringParam(params: URLSearchParams, key: string) {
  const value = params.get(key);
  return value && value.length > 0 ? value : null;
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

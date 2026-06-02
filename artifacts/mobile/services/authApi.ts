import * as WebBrowser from "expo-web-browser";

import type { ActivationLanguage } from "./activationFlow";
import {
  buildSupabaseAuthorizeUrl,
  mobileAuthCallbackUrl,
  normalizeSupabaseAuthError,
  normalizeSupabaseSession,
  parseSupabaseCallbackUrl,
  supabaseHeaders,
  trimSupabaseUrl,
  type SupabaseAuthProvider,
} from "./supabaseAuthRest";

export type MobileAuthProvider = "email" | "apple" | "google" | "offline";
export type MobileAuthError =
  | "invalid_email"
  | "weak_password"
  | "email_taken"
  | "invalid_credentials"
  | "email_confirmation_required"
  | "provider_unavailable"
  | "network";

export interface MobileAuthUser {
  id: string;
  email: string;
  name: string | null;
  authProvider: MobileAuthProvider;
  language: ActivationLanguage;
}

export type MobileAuthResult =
  | { ok: true; user: MobileAuthUser; sessionToken: string; refreshToken?: string | null; expiresAt: string; offline: boolean }
  | { ok: false; error: MobileAuthError };

export interface AuthProviderConfig {
  email: { enabled: boolean; persistent: boolean };
  apple: { enabled: boolean };
  google: { enabled: boolean };
  missing: string[];
}

export async function registerWithEmail(input: {
  email: string;
  password: string;
  language: ActivationLanguage;
}): Promise<MobileAuthResult> {
  if (!isValidEmail(input.email)) return { ok: false, error: "invalid_email" };
  if (input.password.length < 6) return { ok: false, error: "weak_password" };
  const supabase = supabaseConfig();
  if (supabase) return registerWithSupabaseEmail(supabase, input);
  return maybeOfflineEmailSession(input.email, input.language);
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
  language: ActivationLanguage;
}): Promise<MobileAuthResult> {
  if (!isValidEmail(input.email)) return { ok: false, error: "invalid_email" };
  if (input.password.length < 6) return { ok: false, error: "weak_password" };
  const supabase = supabaseConfig();
  if (supabase) return loginWithSupabaseEmail(supabase, input);
  return maybeOfflineEmailSession(input.email, input.language);
}

export async function fetchAuthProviderConfig(): Promise<AuthProviderConfig | null> {
  const supabase = supabaseConfig();
  if (supabase) return fetchSupabaseAuthProviderConfig(supabase);
  return null;
}

export async function sendPasswordResetEmail(email: string): Promise<{ ok: true } | { ok: false; error: MobileAuthError }> {
  if (!isValidEmail(email)) return { ok: false, error: "invalid_email" };
  const supabase = supabaseConfig();
  if (!supabase) return { ok: false, error: "provider_unavailable" };

  try {
    const response = await fetch(`${supabase.url}/auth/v1/recover`, {
      method: "POST",
      headers: supabaseHeaders(supabase.key),
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        redirect_to: mobileAuthCallbackUrl(),
      }),
    });
    const data = await readJson(response);
    if (!response.ok) return { ok: false, error: normalizeSupabaseAuthError(data) };
    return { ok: true };
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function logoutSupabaseSession(sessionToken?: string): Promise<void> {
  const supabase = supabaseConfig();
  if (!supabase || !sessionToken || sessionToken.startsWith("offline-")) return;
  await fetch(`${supabase.url}/auth/v1/logout`, {
    method: "POST",
    headers: supabaseHeaders(supabase.key, sessionToken),
  }).catch(() => {});
}

export async function updateSupabasePassword(input: {
  password: string;
  sessionToken?: string;
}): Promise<{ ok: true } | { ok: false; error: MobileAuthError }> {
  if (input.password.length < 6) return { ok: false, error: "weak_password" };
  const supabase = supabaseConfig();
  const sessionToken = input.sessionToken?.trim();
  if (!supabase || !sessionToken || sessionToken.startsWith("offline-")) return { ok: false, error: "provider_unavailable" };

  try {
    const response = await fetch(`${supabase.url}/auth/v1/user`, {
      method: "PUT",
      headers: supabaseHeaders(supabase.key, sessionToken),
      body: JSON.stringify({ password: input.password }),
    });
    const data = await readJson(response);
    if (!response.ok) return { ok: false, error: normalizeSupabaseAuthError(data) };
    return { ok: true };
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function deleteSupabaseAccount(sessionToken?: string): Promise<{ ok: true } | { ok: false; error: MobileAuthError }> {
  const supabase = supabaseConfig();
  if (!supabase || !sessionToken || sessionToken.startsWith("offline-")) return { ok: false, error: "provider_unavailable" };

  try {
    const response = await fetch(`${supabase.url}/functions/v1/delete-account`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(supabase.key, sessionToken),
        accept: "application/json",
      },
    });
    if (response.ok) return { ok: true };
    if (response.status === 401 || response.status === 403) return { ok: false, error: "invalid_credentials" };
    if (response.status === 404) return { ok: false, error: "provider_unavailable" };
    return { ok: false, error: "network" };
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function signInWithOAuth(provider: "apple" | "google", language: ActivationLanguage): Promise<MobileAuthResult> {
  const supabase = supabaseConfig();
  if (supabase) return signInWithSupabaseOAuth(supabase, provider, language);
  return { ok: false, error: "provider_unavailable" };
}

export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: trimSupabaseUrl(url), key };
}

export async function syncFishAiProfile(profile: {
  authUserId?: string;
  authSessionToken?: string;
  email?: string;
  name?: string;
  language?: ActivationLanguage;
  authProvider?: MobileAuthProvider | "";
  locationName?: string;
  lat?: number | null;
  lng?: number | null;
  fishingStyles?: string[];
  targetSpecies?: string[];
  level?: string;
  fishingModes?: string[];
  gear?: string[];
  activationCompleted?: boolean;
  onboardingCompleted?: boolean;
  shareLocation?: boolean;
  publicProfile?: boolean;
  notificationBestWindows?: boolean;
  notificationWeather?: boolean;
  notificationReminders?: boolean;
  notificationCommunity?: boolean;
  lengthUnit?: string;
  temperatureUnit?: string;
  windUnit?: string;
  weightUnit?: string;
}) {
  const supabase = supabaseConfig();
  if (!supabase || !profile.authUserId || !profile.authSessionToken) return;
  if (profile.authProvider === "offline" || profile.authSessionToken.startsWith("offline-")) return;

  const authProvider = profile.authProvider === "apple" || profile.authProvider === "google" ? profile.authProvider : "email";
  await upsertSupabaseRow(supabase, profile.authSessionToken, "fish_ai_profiles", {
    id: profile.authUserId,
    email: profile.email ?? "",
    name: profile.name || null,
    language: profile.language === "en" ? "en" : "fr",
    auth_provider: authProvider,
    location_name: profile.locationName || "Position actuelle",
    lat: profile.lat ?? null,
    lng: profile.lng ?? null,
    preferences: {
      fishingStyles: profile.fishingStyles ?? [],
      targetSpecies: profile.targetSpecies ?? [],
      level: profile.level ?? "",
      fishingModes: profile.fishingModes ?? [],
      gear: profile.gear ?? [],
    },
    activation_completed: Boolean(profile.activationCompleted),
    onboarding_completed: Boolean(profile.onboardingCompleted),
  });

  await upsertSupabaseRow(supabase, profile.authSessionToken, "fish_ai_user_settings", {
    id: profile.authUserId,
    privacy: {
      shareLocation: profile.shareLocation ?? true,
      publicProfile: profile.publicProfile ?? false,
    },
    notifications: {
      activityPeak: profile.notificationBestWindows ?? true,
      dailyWeather: profile.notificationWeather ?? true,
      tripReminders: profile.notificationReminders ?? true,
      community: profile.notificationCommunity ?? false,
    },
    units: {
      length: profile.lengthUnit ?? "cm",
      temperature: profile.temperatureUnit ?? "c",
      wind: profile.windUnit ?? "kts",
      weight: profile.weightUnit ?? "kg",
    },
  });
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase());
}

async function registerWithSupabaseEmail(
  supabase: { url: string; key: string },
  input: { email: string; password: string; language: ActivationLanguage },
): Promise<MobileAuthResult> {
  try {
    const response = await fetch(`${supabase.url}/auth/v1/signup`, {
      method: "POST",
      headers: supabaseHeaders(supabase.key),
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        data: {
          language: input.language,
          provider: "email",
        },
      }),
    });
    const data = await readJson(response);
    if (!response.ok) return { ok: false, error: normalizeSupabaseAuthError(data) };
    return normalizeSupabaseSession(data, "email", input.language);
  } catch {
    return { ok: false, error: "network" };
  }
}

async function loginWithSupabaseEmail(
  supabase: { url: string; key: string },
  input: { email: string; password: string; language: ActivationLanguage },
): Promise<MobileAuthResult> {
  try {
    const response = await fetch(`${supabase.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: supabaseHeaders(supabase.key),
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: input.password,
      }),
    });
    const data = await readJson(response);
    if (!response.ok) return { ok: false, error: normalizeSupabaseAuthError(data) };
    return normalizeSupabaseSession(data, "email", input.language);
  } catch {
    return { ok: false, error: "network" };
  }
}

async function fetchSupabaseAuthProviderConfig(supabase: { url: string; key: string }): Promise<AuthProviderConfig | null> {
  try {
    const response = await fetch(`${supabase.url}/auth/v1/settings`, {
      headers: {
        apikey: supabase.key,
        authorization: `Bearer ${supabase.key}`,
        accept: "application/json",
      },
    });
    const data = await readJson(response) as {
      external?: Partial<Record<"email" | "apple" | "google", boolean>>;
      disable_signup?: boolean;
    };
    if (!response.ok || !data.external) return null;
    const config = {
      email: { enabled: Boolean(data.external.email) && !data.disable_signup, persistent: true },
      apple: { enabled: Boolean(data.external.apple) },
      google: { enabled: Boolean(data.external.google) },
      missing: [] as string[],
    };
    if (!config.apple.enabled) config.missing.push("apple");
    if (!config.google.enabled) config.missing.push("google");
    return config;
  } catch {
    return null;
  }
}

async function signInWithSupabaseOAuth(
  supabase: { url: string; key: string },
  provider: "apple" | "google",
  language: ActivationLanguage,
): Promise<MobileAuthResult> {
  try {
    const settings = await fetchSupabaseAuthProviderConfig(supabase);
    if (settings && !settings[provider].enabled) return { ok: false, error: "provider_unavailable" };

    const redirectUri = mobileAuthCallbackUrl();
    const url = buildSupabaseAuthorizeUrl({ url: supabase.url, provider, redirectTo: redirectUri, language });
    const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
    if (result.type !== "success" || !("url" in result)) return { ok: false, error: "provider_unavailable" };

    const parsed = parseSupabaseCallbackUrl(result.url);
    if ("error" in parsed) return { ok: false, error: normalizeSupabaseAuthError(parsed) };

    return completeSupabaseSessionFromTokens(supabase, parsed.accessToken, parsed.refreshToken, parsed.expiresIn, provider, language);
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function completeSupabaseAuthRedirect(url: string, language: ActivationLanguage): Promise<MobileAuthResult> {
  const supabase = supabaseConfig();
  if (!supabase) return { ok: false, error: "provider_unavailable" };
  const parsed = parseSupabaseCallbackUrl(url);
  if ("error" in parsed) return { ok: false, error: normalizeSupabaseAuthError(parsed) };
  return completeSupabaseSessionFromTokens(supabase, parsed.accessToken, parsed.refreshToken, parsed.expiresIn, "email", language);
}

async function completeSupabaseSessionFromTokens(
  supabase: { url: string; key: string },
  accessToken: string,
  refreshToken: string | null,
  expiresIn: number,
  fallbackProvider: SupabaseAuthProvider,
  language: ActivationLanguage,
): Promise<MobileAuthResult> {
  const userResponse = await fetch(`${supabase.url}/auth/v1/user`, {
    headers: {
      apikey: supabase.key,
      authorization: `Bearer ${accessToken}`,
      accept: "application/json",
    },
  });
  const user = await readJson(userResponse);
  if (!userResponse.ok) return { ok: false, error: normalizeSupabaseAuthError(user) };

  return normalizeSupabaseSession(
    {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
      user: withProviderFallback(user, fallbackProvider),
    },
    fallbackProvider,
    language,
  );
}

async function upsertSupabaseRow(
  supabase: { url: string; key: string },
  sessionToken: string,
  table: "fish_ai_profiles" | "fish_ai_user_settings",
  row: Record<string, unknown>,
) {
  const response = await fetch(`${supabase.url}/rest/v1/${table}?on_conflict=id`, {
    method: "POST",
    headers: {
      ...supabaseHeaders(supabase.key, sessionToken),
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(row),
  });
  if (!response.ok) throw new Error(`Supabase ${table} sync failed`);
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function withProviderFallback(raw: unknown, provider: SupabaseAuthProvider) {
  const user = raw as { app_metadata?: Record<string, unknown> };
  return {
    ...user,
    app_metadata: {
      ...(user.app_metadata ?? {}),
      provider: user.app_metadata?.provider ?? provider,
    },
  };
}

function maybeOfflineEmailSession(email: string, language: ActivationLanguage): MobileAuthResult {
  if (!allowsOfflineAuth()) {
    return { ok: false, error: "provider_unavailable" };
  }
  const normalized = email.trim().toLowerCase();
  const now = Date.now();
  return {
    ok: true,
    offline: true,
    sessionToken: `offline-${normalized}-${now}`,
    expiresAt: new Date(now + 1000 * 60 * 60 * 24 * 30).toISOString(),
    user: {
      id: `offline-${normalized}`,
      email: normalized,
      name: normalized.split("@")[0] ?? null,
      authProvider: "offline",
      language,
    },
  };
}

function allowsOfflineAuth() {
  if (process.env.EXPO_PUBLIC_ALLOW_OFFLINE_AUTH !== "1") return false;
  return process.env.NODE_ENV !== "production" &&
    process.env.EXPO_PUBLIC_APP_ENV !== "production" &&
    process.env.EAS_BUILD_PROFILE !== "production";
}

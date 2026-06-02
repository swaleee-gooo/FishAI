declare const process: { env?: Record<string, string | undefined> } | undefined;

function envValue(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env?.[name];
}

function isLocalDomain(domain: string): boolean {
  const normalized = domain.toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  return normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized.startsWith("localhost:") ||
    normalized.startsWith("127.0.0.1:");
}

function normalizeApiBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export function apiBaseUrl(): string | null {
  const explicit = envValue("EXPO_PUBLIC_API_BASE_URL");
  if (explicit) return normalizeApiBaseUrl(explicit);

  const domain = envValue("EXPO_PUBLIC_DOMAIN");
  if (!domain || isLocalDomain(domain)) return null;

  const origin = domain.startsWith("http://") || domain.startsWith("https://")
    ? domain
    : `https://${domain}`;
  return `${origin.replace(/\/+$/, "")}/api`;
}

import { supabaseHeaders } from "@/services/supabaseAuthRest";

export const CAPTURE_PHOTO_BUCKET = "fish-ai-catch-photos";

export interface CapturePhotoProfile {
  authUserId?: string;
  authSessionToken?: string;
  authProvider?: string;
}

export type CapturePhotoUploadResult =
  | { ok: true; localUri: string | null; storagePath: string; uploaded: true }
  | { ok: false; localUri: string | null; storagePath: null; uploaded: false; reason: "missing_image" | "offline" | "provider_unavailable" | "network" };

export async function uploadCapturePhoto(
  profile: CapturePhotoProfile,
  input: {
    base64: string | null | undefined;
    localUri?: string | null;
    contentType?: string | null;
    extension?: string | null;
    capturedAt?: string;
  },
): Promise<CapturePhotoUploadResult> {
  const localUri = input.localUri ?? null;
  if (!input.base64) return { ok: false, localUri, storagePath: null, uploaded: false, reason: "missing_image" };
  if (!canUploadRemote(profile)) return { ok: false, localUri, storagePath: null, uploaded: false, reason: "offline" };

  const config = supabaseConfig();
  if (!config) return { ok: false, localUri, storagePath: null, uploaded: false, reason: "provider_unavailable" };

  const storagePath = capturePhotoPath({
    userId: profile.authUserId,
    capturedAt: input.capturedAt ?? new Date().toISOString(),
    extension: input.extension ?? extensionFromContentType(input.contentType) ?? "jpg",
  });

  try {
    const response = await fetch(`${config.url}/storage/v1/object/${CAPTURE_PHOTO_BUCKET}/${encodeStoragePath(storagePath)}`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(config.key, profile.authSessionToken),
        "content-type": input.contentType ?? "image/jpeg",
        "x-upsert": "false",
      },
      body: base64ToUint8Array(input.base64) as unknown as BodyInit,
    });
    if (!response.ok) return { ok: false, localUri, storagePath: null, uploaded: false, reason: "network" };
    return { ok: true, localUri, storagePath, uploaded: true };
  } catch {
    return { ok: false, localUri, storagePath: null, uploaded: false, reason: "network" };
  }
}

function canUploadRemote(profile: CapturePhotoProfile): profile is Required<Pick<CapturePhotoProfile, "authUserId" | "authSessionToken">> & CapturePhotoProfile {
  return Boolean(
    profile.authUserId &&
      profile.authSessionToken &&
      profile.authProvider !== "offline" &&
      !profile.authSessionToken.startsWith("offline-"),
  );
}

function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

export function capturePhotoPath(input: { userId: string; capturedAt: string; extension: string }): string {
  const date = new Date(input.capturedAt);
  const year = Number.isNaN(date.getTime()) ? "unknown-year" : String(date.getUTCFullYear());
  const month = Number.isNaN(date.getTime()) ? "unknown-month" : String(date.getUTCMonth() + 1).padStart(2, "0");
  const safeExtension = input.extension.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  return `${input.userId}/${year}/${month}/${createUuid()}.${safeExtension}`;
}

export function extensionFromContentType(contentType?: string | null): string | null {
  if (!contentType) return null;
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("heic")) return "heic";
  if (contentType.includes("heif")) return "heif";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  return null;
}

export function extensionFromUri(uri?: string | null): string | null {
  if (!uri) return null;
  const clean = uri.split("?")[0] ?? "";
  const match = /\.([a-zA-Z0-9]+)$/.exec(clean);
  return match?.[1]?.toLowerCase() ?? null;
}

function encodeStoragePath(value: string): string {
  return value.split("/").map(encodeURIComponent).join("/");
}

function base64ToUint8Array(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function createUuid(): string {
  const maybeCrypto = globalThis.crypto as Crypto | undefined;
  if (maybeCrypto?.randomUUID) return maybeCrypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) => {
    const value = Number(char);
    const random = Math.floor(Math.random() * 256);
    return (value ^ (random & (15 >> (value / 4)))).toString(16);
  });
}

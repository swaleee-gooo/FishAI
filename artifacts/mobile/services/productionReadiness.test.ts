import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const mobileRoot = process.cwd();
const workspaceRoot = path.resolve(mobileRoot, "../..");

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(workspaceRoot, relativePath), "utf8")) as T;
}

function pluginNames(plugins: unknown[]): string[] {
  return plugins.map((plugin) => Array.isArray(plugin) ? String(plugin[0]) : String(plugin));
}

const app = readJson<{
  expo: {
    scheme?: string;
    ios?: { bundleIdentifier?: string; infoPlist?: Record<string, unknown> };
    android?: { package?: string; permissions?: string[] };
    plugins?: unknown[];
  };
}>("artifacts/mobile/app.json").expo;

assert.equal(app.scheme, "bitepilot", "deep link scheme should be bitepilot");
assert.equal(app.ios?.bundleIdentifier, "com.idrisscarta.bitepilotai", "iOS should use the production bundle id");
assert.equal(app.android?.package, "com.idrisscarta.bitepilotai", "Android should use the production package");
assert(!app.ios?.bundleIdentifier?.endsWith(".dev"), "production bundle id should not end with .dev");

const plist = app.ios?.infoPlist ?? {};
for (const key of [
  "NSLocationWhenInUseUsageDescription",
  "NSCameraUsageDescription",
  "NSPhotoLibraryUsageDescription",
  "NSPhotoLibraryAddUsageDescription",
]) {
  assert(plist[key], `iOS permission ${key} should be configured`);
}

const permissions = new Set(app.android?.permissions ?? []);
for (const permission of ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "CAMERA", "READ_MEDIA_IMAGES", "READ_EXTERNAL_STORAGE"]) {
  assert(permissions.has(permission), `Android permission ${permission} should be configured`);
}
assert(
  (app.android as { blockedPermissions?: string[] } | undefined)?.blockedPermissions?.includes("android.permission.RECORD_AUDIO"),
  "Android should explicitly block microphone permission",
);

const plugins = pluginNames(app.plugins ?? []);
for (const plugin of ["expo-router", "expo-camera", "expo-image-picker", "expo-location", "expo-web-browser"]) {
  assert(plugins.includes(plugin), `Expo plugin ${plugin} should be configured`);
}
assert(!JSON.stringify(app.plugins).includes("replit.com"), "production app config should not keep a Replit router origin");

const eas = readJson<{
  build?: {
    production?: {
      channel?: string;
      env?: Record<string, string>;
      android?: { buildType?: string };
      ios?: { simulator?: boolean };
    };
  };
  submit?: { production?: { ios?: { ascAppId?: string }; android?: { track?: string } } };
}>("artifacts/mobile/eas.json");
assert.equal(eas.build?.production?.channel, "production");
assert.equal(eas.build?.production?.env?.EXPO_PUBLIC_APP_ENV, "production");
assert.equal(eas.build?.production?.env?.EXPO_PUBLIC_ALLOW_OFFLINE_AUTH, "0");
assert.equal(eas.build?.production?.android?.buildType, "app-bundle");
assert.equal(eas.build?.production?.ios?.simulator, false);
assert(eas.submit?.production?.ios?.ascAppId, "iOS submit ASC app id should be configured");
assert.equal(eas.submit?.production?.android?.track, "internal");

const migrations = readdirSync(path.join(workspaceRoot, "supabase/migrations"))
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(path.join(workspaceRoot, "supabase/migrations", file), "utf8"))
  .join("\n");
assert(migrations.includes("fish-ai-catch-photos"), "capture photo storage bucket should be migrated");
assert(migrations.includes("fish_ai_catch_photos_insert_own"), "capture photo insert policy should be migrated");

console.log("production readiness tests passed");

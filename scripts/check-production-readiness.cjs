const fs = require("node:fs");
const path = require("node:path");

const workspaceRoot = path.resolve(__dirname, "..");
const strictEnv = process.argv.includes("--strict-env");
const failures = [];

function fail(message) {
  failures.push(message);
}

function read(relativePath) {
  return fs.readFileSync(path.join(workspaceRoot, relativePath), "utf8");
}

function readJson(relativePath) {
  return JSON.parse(read(relativePath));
}

function hasEnvKey(file, key) {
  return new RegExp(`^${key}=`, "m").test(file);
}

function pluginNames(plugins) {
  return plugins.map((plugin) => Array.isArray(plugin) ? plugin[0] : plugin);
}

function requireEnv(name, options = {}) {
  const value = process.env[name]?.trim();
  if (!value) {
    fail(`Missing production env: ${name}`);
    return;
  }
  if (options.startsWith && !value.startsWith(options.startsWith)) {
    fail(`${name} must start with ${options.startsWith}`);
  }
  if (options.endsWith && !value.endsWith(options.endsWith)) {
    fail(`${name} must end with ${options.endsWith}`);
  }
  if (options.minLength && value.length < options.minLength) {
    fail(`${name} must be at least ${options.minLength} characters`);
  }
}

function checkEnvExample() {
  const envExample = read(".env.example");
  for (const key of [
    "OPENAI_API_KEY",
    "PUBLIC_API_BASE_URL",
    "DATABASE_URL",
    "AUTH_STATE_SECRET",
    "EXPO_PUBLIC_API_BASE_URL",
    "EXPO_PUBLIC_SUPABASE_URL",
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "EXPO_PUBLIC_SUPABASE_ANON_KEY",
    "GOOGLE_IOS_CLIENT_ID",
    "GOOGLE_ANDROID_CLIENT_ID",
    "GOOGLE_WEB_CLIENT_ID",
    "APPLE_BUNDLE_ID",
    "APPLE_SERVICE_ID",
    "APPLE_TEAM_ID",
    "APPLE_KEY_ID",
    "APPLE_PRIVATE_KEY_PATH",
  ]) {
    if (!hasEnvKey(envExample, key)) fail(`.env.example missing ${key}`);
  }
}

function checkMobileConfig() {
  const app = readJson("artifacts/mobile/app.json").expo;
  if (app.scheme !== "bitepilot") fail("Expo scheme must be bitepilot");
  if (app.ios?.bundleIdentifier !== "com.idrisscarta.bitepilotai") fail("iOS bundle identifier must be production com.idrisscarta.bitepilotai");
  if (app.android?.package !== "com.idrisscarta.bitepilotai") fail("Android package must be com.idrisscarta.bitepilotai");
  if (app.ios?.bundleIdentifier?.endsWith(".dev")) fail("iOS production bundle identifier must not end with .dev");

  const iosPlist = app.ios?.infoPlist ?? {};
  for (const key of ["NSLocationWhenInUseUsageDescription", "NSCameraUsageDescription", "NSPhotoLibraryUsageDescription", "NSPhotoLibraryAddUsageDescription"]) {
    if (!iosPlist[key]) fail(`app.json missing iOS permission string ${key}`);
  }

  const androidPermissions = new Set(app.android?.permissions ?? []);
  for (const permission of ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "CAMERA", "READ_MEDIA_IMAGES", "READ_EXTERNAL_STORAGE"]) {
    if (!androidPermissions.has(permission)) fail(`app.json missing Android permission ${permission}`);
  }
  if (!(app.android?.blockedPermissions ?? []).includes("android.permission.RECORD_AUDIO")) {
    fail("app.json should block android.permission.RECORD_AUDIO");
  }

  const names = pluginNames(app.plugins ?? []);
  for (const plugin of ["expo-router", "expo-camera", "expo-image-picker", "expo-location", "expo-web-browser"]) {
    if (!names.includes(plugin)) fail(`app.json missing Expo plugin ${plugin}`);
  }

  const routerPlugin = (app.plugins ?? []).find((plugin) => Array.isArray(plugin) && plugin[0] === "expo-router");
  if (routerPlugin && JSON.stringify(routerPlugin).includes("replit.com")) {
    fail("expo-router origin must not point to Replit in production");
  }
}

function checkEas() {
  const eas = readJson("artifacts/mobile/eas.json");
  const production = eas.build?.production;
  if (production?.channel !== "production") fail("EAS production channel must be production");
  if (production?.env?.EXPO_PUBLIC_APP_ENV !== "production") fail("EAS production env must set EXPO_PUBLIC_APP_ENV=production");
  if (production?.env?.EXPO_PUBLIC_ALLOW_OFFLINE_AUTH !== "0") fail("EAS production env must disable offline auth");
  if (production?.android?.buildType !== "app-bundle") fail("EAS Android production build must generate an app-bundle");
  if (production?.ios?.simulator !== false) fail("EAS iOS production build must target physical devices");
  if (!eas.submit?.production?.ios?.ascAppId) fail("EAS submit.production.ios.ascAppId is missing");
  if (eas.submit?.production?.android?.track !== "internal") fail("EAS submit.production.android.track should be internal until release promotion");
}

function checkSupabaseStorage() {
  const migrations = fs.readdirSync(path.join(workspaceRoot, "supabase", "migrations"))
    .filter((file) => file.endsWith(".sql"))
    .map((file) => read(path.join("supabase", "migrations", file)))
    .join("\n");
  for (const expected of [
    "fish-ai-catch-photos",
    "storage.buckets",
    "fish_ai_catch_photos_select_own",
    "fish_ai_catch_photos_insert_own",
    "fish_ai_catch_photos_update_own",
    "fish_ai_catch_photos_delete_own",
  ]) {
    if (!migrations.includes(expected)) fail(`Supabase storage migration missing ${expected}`);
  }
}

function checkDocs() {
  for (const file of ["docs/run-production.md", "docs/production-readiness.md", "docs/release-status.md"]) {
    if (!fs.existsSync(path.join(workspaceRoot, file))) fail(`Missing ${file}`);
  }
}

function checkStrictEnv() {
  if (!strictEnv) return;
  requireEnv("OPENAI_API_KEY", { startsWith: "sk-", minLength: 20 });
  requireEnv("PUBLIC_API_BASE_URL", { startsWith: "https://" });
  requireEnv("DATABASE_URL", { startsWith: "postgres" });
  requireEnv("AUTH_STATE_SECRET", { minLength: 32 });
  requireEnv("EXPO_PUBLIC_API_BASE_URL", { startsWith: "https://", endsWith: "/api" });
  requireEnv("EXPO_PUBLIC_SUPABASE_URL", { startsWith: "https://" });
  if (!process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
    fail("Missing production env: EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY or EXPO_PUBLIC_SUPABASE_ANON_KEY");
  }
  requireEnv("GOOGLE_IOS_CLIENT_ID");
  requireEnv("GOOGLE_ANDROID_CLIENT_ID");
  requireEnv("GOOGLE_WEB_CLIENT_ID");
  requireEnv("APPLE_BUNDLE_ID");
  requireEnv("APPLE_SERVICE_ID");
  requireEnv("APPLE_TEAM_ID");
  requireEnv("APPLE_KEY_ID");
}

checkEnvExample();
checkMobileConfig();
checkEas();
checkSupabaseStorage();
checkDocs();
checkStrictEnv();

if (failures.length > 0) {
  console.error("Production readiness check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(strictEnv ? "Production readiness and env check passed" : "Production readiness config check passed");

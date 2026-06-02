const fs = require("node:fs");
const path = require("node:path");

const workspaceRoot = path.resolve(__dirname, "..");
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

function exists(relativePath) {
  return fs.existsSync(path.join(workspaceRoot, relativePath));
}

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "static-build", ".expo", ".git"].includes(entry.name)) {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function assertScript(packageJson, name) {
  if (!packageJson.scripts || typeof packageJson.scripts[name] !== "string") {
    fail(`Missing package.json script: ${name}`);
  }
}

function lintRootScripts() {
  const rootPackage = readJson("package.json");
  for (const script of ["lint", "test", "typecheck", "build", "build:mockup", "build:packages", "production:check"]) {
    assertScript(rootPackage, script);
  }

  if (rootPackage.scripts.build?.includes("@workspace/mockup-sandbox")) {
    fail("Root build should not depend on @workspace/mockup-sandbox; use build:mockup/build:all instead.");
  }

  const scriptsPackage = readJson("scripts/package.json");
  assertScript(scriptsPackage, "test");
}

function lintCiAndDocs() {
  for (const requiredPath of [
    ".github/workflows/ci.yml",
    ".env.example",
    "docs/run-local-windows.md",
    "docs/run-production.md",
    "docs/production-readiness.md",
  ]) {
    if (!exists(requiredPath)) {
      fail(`Missing required quality file: ${requiredPath}`);
    }
  }

  if (exists(".github/workflows/ci.yml")) {
    const ci = read(".github/workflows/ci.yml");
    for (const command of ["pnpm install --frozen-lockfile", "pnpm run typecheck", "pnpm test", "pnpm run build"]) {
      if (!ci.includes(command)) fail(`CI does not run: ${command}`);
    }
  }
}

function lintEnvExample() {
  if (!exists(".env.example")) return;

  const envExample = read(".env.example");
  for (const key of [
    "OPENAI_API_KEY",
    "PUBLIC_API_BASE_URL",
    "DATABASE_URL",
    "AUTH_STATE_SECRET",
    "PORT",
    "NODE_ENV",
    "EXPO_PUBLIC_API_BASE_URL",
    "EXPO_PUBLIC_SUPABASE_URL",
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "EXPO_PUBLIC_SUPABASE_ANON_KEY",
    "EXPO_PUBLIC_AUTH_CALLBACK_URL",
    "EXPO_PUBLIC_APP_ENV",
    "EXPO_PUBLIC_ALLOW_OFFLINE_AUTH",
    "EXPO_PUBLIC_FISH_AI_CONDITIONS_URL",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "GOOGLE_IOS_CLIENT_ID",
    "GOOGLE_ANDROID_CLIENT_ID",
    "GOOGLE_WEB_CLIENT_ID",
    "APPLE_BUNDLE_ID",
    "APPLE_SERVICE_ID",
    "APPLE_TEAM_ID",
    "APPLE_KEY_ID",
    "APPLE_PRIVATE_KEY_PATH",
  ]) {
    if (!envExample.includes(`${key}=`)) {
      fail(`.env.example is missing ${key}`);
    }
  }
}

function lintMobileEnvSafety() {
  const mobileFiles = walk(path.join(workspaceRoot, "artifacts", "mobile"))
    .filter((file) => /\.(ts|tsx|js|json)$/.test(file));

  for (const file of mobileFiles) {
    const relativePath = path.relative(workspaceRoot, file);
    const content = fs.readFileSync(file, "utf8");
    if (content.includes("https://localhost/api")) {
      fail(`${relativePath} still hardcodes https://localhost/api`);
    }
  }

  const eas = readJson("artifacts/mobile/eas.json");
  const productionEnv = eas?.build?.production?.env ?? {};
  if (productionEnv.EXPO_PUBLIC_ALLOW_OFFLINE_AUTH !== "0") {
    fail("artifacts/mobile/eas.json production must set EXPO_PUBLIC_ALLOW_OFFLINE_AUTH to 0");
  }
}

function lintReactNativeWebShadows() {
  const shadowPattern = /\bshadow(?:Color|Offset|Opacity|Radius)\s*:/;
  const files = [
    ...walk(path.join(workspaceRoot, "artifacts", "mobile", "app")),
    ...walk(path.join(workspaceRoot, "artifacts", "mobile", "components")),
  ].filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".native.tsx"));

  for (const file of files) {
    const relativePath = path.relative(workspaceRoot, file);
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      if (!shadowPattern.test(line)) return;

      const context = lines.slice(Math.max(0, index - 8), index + 1).join("\n");
      if (!context.includes("Platform.select({") || !context.includes("ios:")) {
        fail(`${relativePath}:${index + 1} uses React Native shadow* style without Platform.select({ ios }) guard`);
      }
    });
  }
}

lintRootScripts();
lintCiAndDocs();
lintEnvExample();
lintMobileEnvSafety();
lintReactNativeWebShadows();

if (failures.length > 0) {
  console.error("Workspace lint failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Workspace lint passed");

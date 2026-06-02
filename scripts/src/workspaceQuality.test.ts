import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const workspaceRoot = path.resolve(process.cwd(), "..");

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(workspaceRoot, relativePath), "utf8")) as T;
}

function read(relativePath: string): string {
  return readFileSync(path.join(workspaceRoot, relativePath), "utf8");
}

function collectTestFiles(dir: string, tests: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "static-build") {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTestFiles(fullPath, tests);
    } else if (entry.isFile() && entry.name.endsWith(".test.ts")) {
      tests.push(path.relative(workspaceRoot, fullPath));
    }
  }
  return tests;
}

const rootPackage = readJson<{ scripts: Record<string, string> }>("package.json");
assert(rootPackage.scripts.test?.includes("pnpm -r"), "root pnpm test should run workspace package tests");
assert(rootPackage.scripts.lint === "node ./scripts/lint-workspace.cjs", "root pnpm lint should run the workspace lint gate");
assert(rootPackage.scripts["production:check"] === "node ./scripts/check-production-readiness.cjs", "root production:check should run the production readiness gate");
assert(rootPackage.scripts.build?.includes("@workspace/api-server"), "root build should include the API package");
assert(rootPackage.scripts.build?.includes("@workspace/mobile"), "root build should include the mobile package");
assert(!rootPackage.scripts.build?.includes("@workspace/mockup-sandbox"), "main build must not be blocked by the mockup sandbox build");
assert(rootPackage.scripts["build:mockup"]?.includes("@workspace/mockup-sandbox"), "mockup sandbox should have a separate build script");

const scriptsPackage = readJson<{ scripts: Record<string, string> }>("scripts/package.json");
assert(scriptsPackage.scripts.test?.includes("run-package-tests.cjs src"), "scripts package tests should be wired into pnpm test");

const tests = collectTestFiles(workspaceRoot).sort();
assert(tests.length >= 23, `expected at least 23 automated test files, found ${tests.length}`);
assert(tests.includes("scripts\\src\\workspaceQuality.test.ts") || tests.includes("scripts/src/workspaceQuality.test.ts"), "workspace quality test should be counted");

for (const requiredPath of [
  ".github/workflows/ci.yml",
  ".env.example",
  "docs/run-local-windows.md",
  "docs/run-production.md",
  "docs/production-readiness.md",
  "docs/release-status.md",
  "scripts/check-production-readiness.cjs",
]) {
  assert(existsSync(path.join(workspaceRoot, requiredPath)), `${requiredPath} should exist`);
  assert(statSync(path.join(workspaceRoot, requiredPath)).size > 0, `${requiredPath} should not be empty`);
}

const ci = read(".github/workflows/ci.yml");
for (const command of ["pnpm install --frozen-lockfile", "pnpm run typecheck", "pnpm test", "pnpm run build"]) {
  assert(ci.includes(command), `CI should run ${command}`);
}

const envExample = read(".env.example");
for (const key of ["OPENAI_API_KEY", "PUBLIC_API_BASE_URL", "DATABASE_URL", "AUTH_STATE_SECRET", "EXPO_PUBLIC_API_BASE_URL", "EXPO_PUBLIC_SUPABASE_URL"]) {
  assert(envExample.includes(`${key}=`), `.env.example should include ${key}`);
}

console.log(`workspace quality tests passed (${tests.length} test files detected)`);

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const roots = process.argv.slice(2);
if (roots.length === 0) {
  console.error("Usage: node run-package-tests.cjs <dir> [dir...]");
  process.exit(1);
}

function collectTests(dir, tests = []) {
  if (!fs.existsSync(dir)) return tests;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTests(fullPath, tests);
    } else if (entry.isFile() && entry.name.endsWith(".test.ts")) {
      tests.push(fullPath);
    }
  }

  return tests;
}

const tests = roots.flatMap((root) => collectTests(path.resolve(process.cwd(), root))).sort();
if (tests.length === 0) {
  console.log("No test files found");
  process.exit(0);
}

let failed = 0;
const pnpmExecPath = process.env.npm_execpath;
const pnpmCommand = pnpmExecPath && pnpmExecPath.toLowerCase().includes("pnpm")
  ? { command: process.execPath, args: [pnpmExecPath] }
  : { command: process.platform === "win32" ? "pnpm.cmd" : "pnpm", args: [] };

for (const testFile of tests) {
  console.log(`\n> ${path.relative(process.cwd(), testFile)}`);
  const result = spawnSync(pnpmCommand.command, [...pnpmCommand.args, "exec", "tsx", testFile], {
    cwd: process.cwd(),
    stdio: "inherit",
  });

  if (result.error) {
    console.error(result.error.message);
    failed += 1;
  } else if (result.status !== 0) {
    failed += 1;
  }
}

console.log(`\n${tests.length - failed}/${tests.length} test files passed`);
process.exit(failed === 0 ? 0 : 1);

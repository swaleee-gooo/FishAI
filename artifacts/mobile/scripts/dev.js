const { spawn } = require("node:child_process");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const env = { ...process.env };
const port = env.PORT || "19006";

if (env.REPLIT_EXPO_DEV_DOMAIN && !env.EXPO_PACKAGER_PROXY_URL) {
  env.EXPO_PACKAGER_PROXY_URL = `https://${env.REPLIT_EXPO_DEV_DOMAIN}`;
}

if (env.REPLIT_DEV_DOMAIN) {
  env.EXPO_PUBLIC_DOMAIN = env.EXPO_PUBLIC_DOMAIN || env.REPLIT_DEV_DOMAIN;
  env.REACT_NATIVE_PACKAGER_HOSTNAME = env.REACT_NATIVE_PACKAGER_HOSTNAME || env.REPLIT_DEV_DOMAIN;
}

if (env.REPL_ID) {
  env.EXPO_PUBLIC_REPL_ID = env.EXPO_PUBLIC_REPL_ID || env.REPL_ID;
}

const child = spawn(
  pnpm,
  ["exec", "expo", "start", "--localhost", "--port", port],
  {
    cwd: projectRoot,
    env,
    stdio: "inherit",
  },
);

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const moonBridgeDir = path.join(os.homedir(), ".codex", "moon-bridge");
const configPath = process.env.MOONBRIDGE_CONFIG || path.join(moonBridgeDir, "config.yml");
const localGo = path.resolve(import.meta.dirname, "..", ".tools", "go", "bin", "go.exe");

function commandExists(name) {
  const result = spawnSync("where", [name], { shell: true, stdio: "ignore" });
  return result.status === 0;
}

function resolveGo() {
  if (fs.existsSync(localGo)) return localGo;
  if (commandExists("go")) return "go";
  return null;
}

if (!fs.existsSync(moonBridgeDir)) {
  throw new Error(`Moon Bridge repo not found: ${moonBridgeDir}`);
}
if (!fs.existsSync(configPath)) {
  throw new Error(`Moon Bridge config not found: ${configPath}. Run .\\bin\\setup-moonbridge.cmd first.`);
}
const goExe = resolveGo();
if (!goExe) {
  throw new Error("Go 1.25+ is required. Install Go or place portable Go at .tools\\go.");
}

console.log(`Starting Moon Bridge with config: ${configPath}`);
console.log("Leave this terminal open while using Codex with DeepSeek.");

const child = spawn(goExe, ["run", "./cmd/moonbridge", "-config", configPath], {
  cwd: moonBridgeDir,
  stdio: "inherit",
  shell: false,
  env: {
    ...process.env,
    GOPROXY: process.env.GOPROXY || "https://goproxy.cn,direct",
  },
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  }
  process.exit(code ?? 0);
});

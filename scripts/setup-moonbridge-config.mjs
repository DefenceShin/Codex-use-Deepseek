import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const moonBridgeDir = path.join(os.homedir(), ".codex", "moon-bridge");
const targetConfig = path.join(moonBridgeDir, "config.yml");
const templatePath = path.join(repoRoot, "moonbridge", "config.deepseek.yml.template");

function nowStamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function readKey() {
  if (process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim()) {
    return process.env.DEEPSEEK_API_KEY.trim();
  }

  const rl = readline.createInterface({ input, output });
  try {
    const key = await rl.question("DEEPSEEK_API_KEY: ");
    return key.trim();
  } finally {
    rl.close();
  }
}

if (!fs.existsSync(moonBridgeDir)) {
  throw new Error(`Moon Bridge repo not found: ${moonBridgeDir}`);
}
if (!fs.existsSync(templatePath)) {
  throw new Error(`Template not found: ${templatePath}`);
}

const key = await readKey();
if (!key) {
  throw new Error("DeepSeek API key is required. Set DEEPSEEK_API_KEY or enter it when prompted.");
}

if (fs.existsSync(targetConfig)) {
  const backup = `${targetConfig}.bak-${nowStamp()}`;
  fs.copyFileSync(targetConfig, backup);
  console.log(`Backed up existing config: ${backup}`);
}

const template = fs.readFileSync(templatePath, "utf8");
fs.writeFileSync(targetConfig, template.replace("__DEEPSEEK_API_KEY__", key), "utf8");

console.log(`Wrote Moon Bridge config: ${targetConfig}`);
console.log("Next: run .\\bin\\start-moonbridge.cmd");

